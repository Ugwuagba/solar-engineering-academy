"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  CheckCheck,
  ArrowRight,
  Megaphone,
  Loader2,
} from "lucide-react";
import type { SerializedAnnouncement } from "@/lib/announcements";
import { withFromParam } from "@/lib/navigation";

interface NotificationBellProps {
  currentPortal?: string;
}

function formatRelativeTime(isoDate: string): string {
  const ts = new Date(isoDate).getTime();
  if (Number.isNaN(ts)) return "";
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return "Just now";
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(isoDate).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

function formatTargetLabel(item: SerializedAnnouncement): string {
  switch (item.audienceType) {
    case "ALL_USERS":
      return "All Users";
    case "ALL_STUDENTS":
      return "All Students";
    case "STAFF_ONLY":
      return "Staff Only";
    case "SPECIFIC_COURSE":
      if (item.targetCourses.length > 0) {
        return item.targetCourses.map((c) => c.code).join(", ");
      }
      return "Course Update";
  }
}

function getPriorityStyle(priority: SerializedAnnouncement["priority"]): {
  label: string;
  classes: string;
} {
  switch (priority) {
    case "URGENT":
      return {
        label: "Urgent",
        classes: "bg-red-50 text-red-700 border-red-200",
      };
    case "IMPORTANT":
      return {
        label: "Important",
        classes: "bg-amber-50 text-amber-800 border-amber-200",
      };
    default:
      return {
        label: "Normal",
        classes: "bg-blue-50 text-blue-700 border-blue-200",
      };
  }
}

export default function NotificationBell({
  currentPortal,
}: NotificationBellProps) {
  const router = useRouter();
  const pathname = usePathname();
  const containerRef = useRef<HTMLDivElement>(null);

  const [isOpen, setIsOpen] = useState(false);
  const [announcements, setAnnouncements] = useState<SerializedAnnouncement[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [isMarkingAll, setIsMarkingAll] = useState(false);

  const fromOrigin =
    currentPortal || (pathname && pathname !== "/announcements" ? pathname : "");

  const fetchAnnouncements = useCallback(async (showSpinner = false) => {
    try {
      if (showSpinner) setIsLoading(true);
      const res = await fetch("/api/announcements", {
        cache: "no-store",
      });
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data?.announcements)) {
        setAnnouncements(data.announcements);
        setUnreadCount(Number(data.unreadCount || 0));
      }
    } catch {
      // Fail silently in header widget
    } finally {
      if (showSpinner) setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/announcements", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && Array.isArray(data?.announcements)) {
          setAnnouncements(data.announcements);
          setUnreadCount(Number(data.unreadCount || 0));
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const handleFocus = () => {
      fetchAnnouncements(false);
    };
    window.addEventListener("focus", handleFocus);
    return () => window.removeEventListener("focus", handleFocus);
  }, [fetchAnnouncements]);

  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    window.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      window.removeEventListener("keydown", handleEscape);
    };
  }, [isOpen]);

  const handleToggleOpen = () => {
    const nextOpen = !isOpen;
    setIsOpen(nextOpen);
    if (nextOpen) {
      fetchAnnouncements(announcements.length === 0);
    }
  };

  const handleMarkAllRead = async () => {
    if (unreadCount === 0 || isMarkingAll) return;
    setIsMarkingAll(true);
    try {
      const res = await fetch("/api/announcements/read", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ markAll: true }),
      });
      if (res.ok) {
        setAnnouncements((prev) => prev.map((item) => ({ ...item, isRead: true })));
        setUnreadCount(0);
      }
    } catch {
      // Ignore network errors cleanly
    } finally {
      setIsMarkingAll(false);
    }
  };

  const handleItemClick = async (item: SerializedAnnouncement) => {
    setIsOpen(false);

    if (!item.isRead) {
      setAnnouncements((prev) =>
        prev.map((a) => (a.id === item.id ? { ...a, isRead: true } : a))
      );
      setUnreadCount((prev) => Math.max(0, prev - 1));
      fetch("/api/announcements/read", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ announcementId: item.id }),
      }).catch(() => {});
    }

    const targetHref = withFromParam(
      `/announcements?open=${encodeURIComponent(item.id)}`,
      fromOrigin
    );
    router.push(targetHref);
  };

  const recentItems = announcements.slice(0, 5);
  const viewAllHref = withFromParam("/announcements", fromOrigin);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={handleToggleOpen}
        aria-label="Announcements and notifications"
        aria-expanded={isOpen}
        className="relative inline-flex items-center justify-center w-9 h-9 rounded-xl bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 shadow-2xs transition-colors cursor-pointer"
        title="Announcements"
      >
        <Bell className="w-4 h-4" />
        {unreadCount > 0 && (
          <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center shadow-xs border border-white leading-none">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 max-w-[calc(100vw-2rem)] bg-white border border-slate-200 shadow-xl rounded-2xl z-50 overflow-hidden text-left">
          {/* Header */}
          <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-2 bg-slate-50/70">
            <div className="flex items-center gap-2">
              <Megaphone className="w-4 h-4 text-[#2B82C9]" />
              <span className="text-sm font-bold text-slate-900">
                Announcements
              </span>
              {unreadCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-[#2B82C9] border border-blue-200">
                  {unreadCount} unread
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={handleMarkAllRead}
              disabled={unreadCount === 0 || isMarkingAll}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#2B82C9] hover:text-[#1e68a6] disabled:text-slate-400 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              <CheckCheck className="w-3.5 h-3.5" />
              <span>Mark all read</span>
            </button>
          </div>

          {/* List */}
          <div className="max-h-96 overflow-y-auto divide-y divide-slate-100">
            {isLoading ? (
              <div className="py-10 flex items-center justify-center text-slate-500 text-xs gap-2">
                <Loader2 className="w-4 h-4 animate-spin text-[#2B82C9]" />
                <span>Loading updates...</span>
              </div>
            ) : recentItems.length === 0 ? (
              <div className="py-10 px-4 text-center space-y-1.5">
                <Megaphone className="w-6 h-6 text-slate-300 mx-auto" />
                <p className="text-xs font-semibold text-slate-700">
                  No announcements yet
                </p>
                <p className="text-[11px] text-slate-500">
                  Platform and course broadcasts will appear here.
                </p>
              </div>
            ) : (
              recentItems.map((item) => {
                const priority = getPriorityStyle(item.priority);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleItemClick(item)}
                    className={`w-full text-left px-4 py-3 hover:bg-slate-50 transition-colors cursor-pointer block ${
                      !item.isRead ? "bg-blue-50/35" : "bg-white"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2 mb-1">
                      <div className="flex items-center gap-1.5 min-w-0">
                        {!item.isRead && (
                          <span
                            className="w-2 h-2 rounded-full bg-[#2B82C9] shrink-0"
                            aria-label="Unread"
                          />
                        )}
                        <span
                          className={`text-[10px] font-bold px-1.5 py-0.5 rounded border shrink-0 ${priority.classes}`}
                        >
                          {priority.label}
                        </span>
                        <span className="text-[11px] font-medium text-slate-500 truncate">
                          {formatTargetLabel(item)}
                        </span>
                      </div>
                      <span className="text-[10px] text-slate-400 shrink-0 whitespace-nowrap">
                        {formatRelativeTime(item.createdAt)}
                      </span>
                    </div>

                    <p
                      className={`text-xs line-clamp-1 ${
                        !item.isRead
                          ? "font-bold text-slate-900"
                          : "font-semibold text-slate-700"
                      }`}
                    >
                      {item.title}
                    </p>
                    <p className="text-[11px] text-slate-500 line-clamp-2 mt-0.5 leading-relaxed">
                      {item.body}
                    </p>
                  </button>
                );
              })
            )}
          </div>

          {/* Footer */}
          <div className="px-4 py-2.5 border-t border-slate-200 bg-slate-50/70">
            <Link
              href={viewAllHref}
              onClick={() => setIsOpen(false)}
              className="w-full inline-flex items-center justify-center gap-1.5 text-xs font-bold text-[#2B82C9] hover:text-[#1e68a6] py-1 transition-colors"
            >
              <span>View All Announcements</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
