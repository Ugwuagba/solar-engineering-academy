"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Megaphone,
  Send,
  CheckCheck,
  Search,
  Trash2,
  Mail,
  Users,
  GraduationCap,
  BookOpen,
  Shield,
  AlertCircle,
  CheckCircle2,
  Clock,
  Loader2,
  ChevronDown,
  ChevronUp,
  Lock,
} from "lucide-react";
import type { SerializedAnnouncement } from "@/lib/announcements";
import type { SafeReturnLink } from "@/lib/navigation";
import { useUnsavedChangesGuard } from "@/hooks/useUnsavedChangesGuard";
import UnsavedChangesModal from "@/components/ui/UnsavedChangesModal";
import ConfirmDeleteModal from "@/components/ui/ConfirmDeleteModal";

export interface SelectableCourseOption {
  id: string;
  code: string;
  title: string;
  status: string;
  enrolledCount: number;
  enrolledUserIds: string[];
}

interface AnnouncementsClientProps {
  initialAnnouncements: SerializedAnnouncement[];
  initialUnreadCount: number;
  initialOpenId?: string | null;
  currentUser: {
    id: string;
    name: string;
    role: string;
  };
  backLink: SafeReturnLink | null;
  canCompose: boolean;
  selectableCourses: SelectableCourseOption[];
  audienceCounts: {
    allUsers: number;
    allStudents: number;
    staffOnly: number;
  };
}

type FeedFilter = "ALL" | "UNREAD" | "COURSE_UPDATES" | "PLATFORM_WIDE";
type PriorityOption = "NORMAL" | "IMPORTANT" | "URGENT";
type AudienceOption =
  | "ALL_USERS"
  | "ALL_STUDENTS"
  | "SPECIFIC_COURSE"
  | "STAFF_ONLY";

function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatRoleLabel(role: string): string {
  return role
    .split("_")
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(" ");
}

function getPriorityMeta(priority: PriorityOption): {
  label: string;
  badgeClass: string;
} {
  switch (priority) {
    case "URGENT":
      return {
        label: "Urgent",
        badgeClass: "bg-red-50 text-red-700 border-red-200",
      };
    case "IMPORTANT":
      return {
        label: "Important",
        badgeClass: "bg-amber-50 text-amber-800 border-amber-200",
      };
    default:
      return {
        label: "Normal",
        badgeClass: "bg-blue-50 text-blue-700 border-blue-200",
      };
  }
}

export default function AnnouncementsClient({
  initialAnnouncements,
  initialUnreadCount,
  initialOpenId = null,
  currentUser,
  backLink,
  canCompose,
  selectableCourses,
  audienceCounts,
}: AnnouncementsClientProps) {
  const isInstructor = currentUser.role === "INSTRUCTOR";

  const [announcements, setAnnouncements] = useState<SerializedAnnouncement[]>(
    () =>
      initialOpenId
        ? initialAnnouncements.map((a) =>
            a.id === initialOpenId ? { ...a, isRead: true } : a
          )
        : initialAnnouncements
  );
  const [unreadCount, setUnreadCount] = useState<number>(() => {
    if (!initialOpenId) return initialUnreadCount;
    const matched = initialAnnouncements.find((a) => a.id === initialOpenId);
    return matched && !matched.isRead
      ? Math.max(0, initialUnreadCount - 1)
      : initialUnreadCount;
  });
  const [activeTab, setActiveTab] = useState<"feed" | "compose">("feed");

  // Feed filters & expanded item
  const [filter, setFilter] = useState<FeedFilter>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(initialOpenId);
  const [isMarkingAll, setIsMarkingAll] = useState(false);

  // Composer state
  const defaultAudience: AudienceOption = isInstructor
    ? "SPECIFIC_COURSE"
    : "ALL_STUDENTS";
  const [audienceType, setAudienceType] =
    useState<AudienceOption>(defaultAudience);
  const [selectedCourseIds, setSelectedCourseIds] = useState<string[]>([]);
  const [priority, setPriority] = useState<PriorityOption>("NORMAL");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [sendEmail, setSendEmail] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const [composerError, setComposerError] = useState<string | null>(null);
  const [publishSuccessBanner, setPublishSuccessBanner] = useState<string | null>(
    null
  );

  // Delete modal state
  const [deleteTarget, setDeleteTarget] =
    useState<SerializedAnnouncement | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // Persist read state on the server when opened via `?open=<id>`
  useEffect(() => {
    if (!initialOpenId) return;
    const match = initialAnnouncements.find((a) => a.id === initialOpenId);
    if (match && !match.isRead) {
      fetch("/api/announcements/read", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ announcementId: initialOpenId }),
      }).catch(() => {});
    }
  }, [initialOpenId, initialAnnouncements]);

  // Distinct recipient count for selected courses
  const specificCourseRecipientCount = useMemo(() => {
    const idSet = new Set<string>();
    const selectedSet = new Set(selectedCourseIds);
    for (const course of selectableCourses) {
      if (selectedSet.has(course.id)) {
        for (const uid of course.enrolledUserIds) {
          idSet.add(uid);
        }
      }
    }
    return idSet.size;
  }, [selectableCourses, selectedCourseIds]);

  const activeRecipientCount = useMemo(() => {
    switch (audienceType) {
      case "ALL_USERS":
        return audienceCounts.allUsers;
      case "ALL_STUDENTS":
        return audienceCounts.allStudents;
      case "STAFF_ONLY":
        return audienceCounts.staffOnly;
      case "SPECIFIC_COURSE":
        return specificCourseRecipientCount;
    }
  }, [audienceType, audienceCounts, specificCourseRecipientCount]);

  const isComposerDirty = Boolean(
    canCompose &&
      (title.trim() ||
        body.trim() ||
        selectedCourseIds.length > 0 ||
        priority !== "NORMAL" ||
        sendEmail ||
        audienceType !== defaultAudience)
  );

  const resetComposer = useCallback(() => {
    setTitle("");
    setBody("");
    setPriority("NORMAL");
    setAudienceType(defaultAudience);
    setSelectedCourseIds([]);
    setSendEmail(false);
    setComposerError(null);
  }, [defaultAudience]);

  const publishAnnouncement = useCallback(async (): Promise<boolean> => {
    if (!canCompose) return false;

    const trimmedTitle = title.trim();
    const trimmedBody = body.trim();

    if (!trimmedTitle) {
      setComposerError("Please enter an announcement title.");
      return false;
    }
    if (!trimmedBody) {
      setComposerError("Please write the announcement message.");
      return false;
    }
    if (audienceType === "SPECIFIC_COURSE" && selectedCourseIds.length === 0) {
      setComposerError("Please select at least one target course.");
      return false;
    }

    setIsPublishing(true);
    setComposerError(null);

    try {
      const res = await fetch("/api/announcements", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: trimmedTitle,
          body: trimmedBody,
          priority,
          audienceType,
          targetCourseIds:
            audienceType === "SPECIFIC_COURSE" ? selectedCourseIds : [],
          sendEmail,
        }),
      });

      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.announcement) {
        setComposerError(
          data?.error || "Failed to publish announcement. Please try again."
        );
        return false;
      }

      const created: SerializedAnnouncement = data.announcement;
      setAnnouncements((prev) => [created, ...prev]);
      setExpandedId(created.id);
      resetComposer();

      const emailSummary = created.sendEmail
        ? ` (${created.emailSentCount} email${
            created.emailSentCount === 1 ? "" : "s"
          } sent)`
        : "";
      setPublishSuccessBanner(
        `Announcement published to ${created.recipientCount} recipient${
          created.recipientCount === 1 ? "" : "s"
        }${emailSummary}.`
      );
      setActiveTab("feed");
      return true;
    } catch {
      setComposerError("Network error while publishing announcement.");
      return false;
    } finally {
      setIsPublishing(false);
    }
  }, [
    canCompose,
    title,
    body,
    priority,
    audienceType,
    selectedCourseIds,
    sendEmail,
    resetComposer,
  ]);

  const {
    isModalOpen: isUnsavedModalOpen,
    isSaving: isSavingBeforeLeave,
    saveError: unsavedSaveError,
    confirmNavigation,
    handleSaveAndLeave,
    handleDiscardAndLeave,
    handleCancelModal,
  } = useUnsavedChangesGuard({
    isDirty: isComposerDirty,
    onSave: publishAnnouncement,
  });

  const handleToggleCourse = (courseId: string) => {
    setSelectedCourseIds((prev) =>
      prev.includes(courseId)
        ? prev.filter((id) => id !== courseId)
        : [...prev, courseId]
    );
  };

  const handleCardClick = async (item: SerializedAnnouncement) => {
    const isExpanding = expandedId !== item.id;
    setExpandedId(isExpanding ? item.id : null);

    if (isExpanding && !item.isRead) {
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
        setAnnouncements((prev) => prev.map((a) => ({ ...a, isRead: true })));
        setUnreadCount(0);
      }
    } catch {
      // Ignore transient network errors
    } finally {
      setIsMarkingAll(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    setDeleteError(null);
    try {
      const res = await fetch(`/api/announcements/${deleteTarget.id}`, {
        method: "DELETE",
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setDeleteError(data?.error || "Failed to delete announcement.");
        return;
      }

      if (!deleteTarget.isRead) {
        setUnreadCount((prev) => Math.max(0, prev - 1));
      }
      setAnnouncements((prev) => prev.filter((a) => a.id !== deleteTarget.id));
      if (expandedId === deleteTarget.id) {
        setExpandedId(null);
      }
      setDeleteTarget(null);
    } catch {
      setDeleteError("Network error while deleting announcement.");
    } finally {
      setIsDeleting(false);
    }
  };

  const filteredAnnouncements = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return announcements.filter((item) => {
      if (filter === "UNREAD" && item.isRead) return false;
      if (
        filter === "COURSE_UPDATES" &&
        item.audienceType !== "SPECIFIC_COURSE"
      ) {
        return false;
      }
      if (
        filter === "PLATFORM_WIDE" &&
        item.audienceType === "SPECIFIC_COURSE"
      ) {
        return false;
      }

      if (!q) return true;
      const inCourses = item.targetCourses.some(
        (c) =>
          c.code.toLowerCase().includes(q) || c.title.toLowerCase().includes(q)
      );
      return (
        item.title.toLowerCase().includes(q) ||
        item.body.toLowerCase().includes(q) ||
        item.authorName.toLowerCase().includes(q) ||
        inCourses
      );
    });
  }, [announcements, filter, searchQuery]);

  const canDeleteAnnouncement = (item: SerializedAnnouncement): boolean => {
    return (
      currentUser.role === "SUPER_ADMIN" ||
      currentUser.role === "PROGRAM_ADMIN" ||
      item.authorId === currentUser.id
    );
  };

  const audienceOptions: {
    key: AudienceOption;
    label: string;
    description: string;
    count: number | null;
    icon: React.ReactNode;
    disabled: boolean;
  }[] = [
    {
      key: "ALL_USERS",
      label: "All Users",
      description: "Every active student & staff member",
      count: isInstructor ? null : audienceCounts.allUsers,
      icon: <Users className="w-4 h-4 text-[#2B82C9]" />,
      disabled: isInstructor,
    },
    {
      key: "ALL_STUDENTS",
      label: "All Students",
      description: "Every active learner account",
      count: isInstructor ? null : audienceCounts.allStudents,
      icon: <GraduationCap className="w-4 h-4 text-emerald-600" />,
      disabled: isInstructor,
    },
    {
      key: "SPECIFIC_COURSE",
      label: "Specific Course(s)",
      description: isInstructor
        ? "Students enrolled in your courses"
        : "Enrolled students in chosen course(s)",
      count: specificCourseRecipientCount,
      icon: <BookOpen className="w-4 h-4 text-amber-600" />,
      disabled: false,
    },
    {
      key: "STAFF_ONLY",
      label: "Staff Only",
      description: "Admins, instructors & LP editors",
      count: isInstructor ? null : audienceCounts.staffOnly,
      icon: <Shield className="w-4 h-4 text-indigo-600" />,
      disabled: isInstructor,
    },
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 py-8 sm:py-10">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        {/* ─── Header Bar ─── */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-200">
          <div className="space-y-1.5">
            {backLink && (
              <div>
                <Link
                  href={backLink.href}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-[#2B82C9] transition-colors"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>{backLink.label}</span>
                </Link>
              </div>
            )}
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-50 text-[#2B82C9] border border-blue-200">
                <Megaphone className="w-3.5 h-3.5" />
                <span>ANNOUNCEMENT CHANNEL</span>
              </span>
              {unreadCount > 0 && (
                <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-50 text-amber-800 border border-amber-200">
                  {unreadCount} Unread
                </span>
              )}
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              Announcements &amp; Notifications
            </h1>
            <p className="text-xs sm:text-sm text-slate-600">
              Platform notices, schedule updates, and course-specific broadcasts.
            </p>
          </div>

          {canCompose && (
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => confirmNavigation(() => setActiveTab("feed"))}
                className={`px-4 py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                  activeTab === "feed"
                    ? "bg-blue-50 border-blue-300 text-blue-700 shadow-2xs"
                    : "bg-white border-slate-200 text-slate-600 hover:bg-slate-100"
                }`}
              >
                Feed ({announcements.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("compose")}
                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                  activeTab === "compose"
                    ? "bg-[#2B82C9] border-[#2B82C9] text-white shadow-sm"
                    : "bg-white border-slate-200 text-slate-700 hover:bg-slate-100"
                }`}
              >
                <Send className="w-3.5 h-3.5" />
                <span>Compose Broadcast</span>
              </button>
            </div>
          )}
        </div>

        {/* ─── Publish Confirmation Banner ─── */}
        {publishSuccessBanner && (
          <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs sm:text-sm font-medium flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
              <span>{publishSuccessBanner}</span>
            </div>
            <button
              type="button"
              onClick={() => setPublishSuccessBanner(null)}
              className="text-xs font-bold text-emerald-700 hover:underline cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* ─── Broadcast Composer Tab ─── */}
        {canCompose && activeTab === "compose" && (
          <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-6 sm:p-8 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-200">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Compose Targeted Announcement
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Send an in-app notification and optional email blast to your chosen audience.
                </p>
              </div>
              <span className="text-xs font-mono font-semibold text-slate-600 bg-slate-100 px-3 py-1 rounded-lg border border-slate-200 self-start sm:self-auto">
                Sender: {formatRoleLabel(currentUser.role)}
              </span>
            </div>

            {composerError && (
              <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <span>{composerError}</span>
              </div>
            )}

            {/* 1. Target Audience */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-700">
                  Target Audience
                </label>
                {isInstructor && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 px-2.5 py-0.5 rounded-full">
                    <Lock className="w-3 h-3" />
                    Instructors can target their assigned courses only
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {audienceOptions.map((option) => {
                  const isSelected = audienceType === option.key;
                  return (
                    <button
                      key={option.key}
                      type="button"
                      disabled={option.disabled}
                      onClick={() => setAudienceType(option.key)}
                      className={`text-left p-4 rounded-xl border transition-all flex flex-col justify-between gap-2 ${
                        option.disabled
                          ? "bg-slate-50 border-slate-200 opacity-50 cursor-not-allowed"
                          : isSelected
                          ? "bg-blue-50/70 border-[#2B82C9] ring-1 ring-[#2B82C9] cursor-pointer shadow-2xs"
                          : "bg-white border-slate-200 hover:bg-slate-50 cursor-pointer"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          {option.icon}
                          <span className="text-xs font-bold text-slate-900">
                            {option.label}
                          </span>
                        </div>
                        {option.count !== null && (
                          <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-full bg-white border border-slate-200 text-slate-700">
                            {option.count}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500 leading-snug">
                        {option.description}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 2. Course Checklist when SPECIFIC_COURSE is selected */}
            {audienceType === "SPECIFIC_COURSE" && (
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-800">
                    Select Target Course(s) ({selectedCourseIds.length} selected)
                  </span>
                  <span className="text-xs font-mono font-semibold text-[#2B82C9]">
                    {specificCourseRecipientCount} active enrolled student
                    {specificCourseRecipientCount === 1 ? "" : "s"}
                  </span>
                </div>

                {selectableCourses.length === 0 ? (
                  <p className="text-xs text-slate-500 py-2">
                    {isInstructor
                      ? "No courses are assigned to your instructor account yet."
                      : "No courses found."}
                  </p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 max-h-60 overflow-y-auto pr-1">
                    {selectableCourses.map((course) => {
                      const checked = selectedCourseIds.includes(course.id);
                      return (
                        <label
                          key={course.id}
                          className={`flex items-center justify-between gap-3 p-3 rounded-xl border text-xs cursor-pointer transition ${
                            checked
                              ? "bg-white border-[#2B82C9] ring-1 ring-[#2B82C9]/40"
                              : "bg-white border-slate-200 hover:border-slate-300"
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => handleToggleCourse(course.id)}
                              className="w-4 h-4 rounded border-slate-300 text-[#2B82C9] focus:ring-[#2B82C9]"
                            />
                            <div className="min-w-0">
                              <span className="font-mono font-bold text-[#2B82C9] mr-1.5">
                                {course.code}
                              </span>
                              <span className="font-semibold text-slate-800 truncate">
                                {course.title}
                              </span>
                            </div>
                          </div>
                          <span className="text-[11px] font-mono text-slate-500 shrink-0">
                            {course.enrolledCount} enrolled
                          </span>
                        </label>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* 3. Priority + Title */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700">
                  Priority
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(["NORMAL", "IMPORTANT", "URGENT"] as PriorityOption[]).map(
                    (p) => {
                      const meta = getPriorityMeta(p);
                      const active = priority === p;
                      return (
                        <button
                          key={p}
                          type="button"
                          onClick={() => setPriority(p)}
                          className={`py-2 px-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                            active
                              ? `${meta.badgeClass} ring-1 ring-current`
                              : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
                          }`}
                        >
                          {meta.label}
                        </button>
                      );
                    }
                  )}
                </div>
              </div>

              <div className="md:col-span-2 space-y-1.5">
                <label
                  htmlFor="announcement-title"
                  className="block text-xs font-bold uppercase tracking-wider text-slate-700"
                >
                  Announcement Title *
                </label>
                <input
                  id="announcement-title"
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Cohort 4 Live Q&A Schedule & Workbook Update"
                  maxLength={160}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-300 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#2B82C9] focus:ring-1 focus:ring-[#2B82C9]"
                />
              </div>
            </div>

            {/* 4. Body */}
            <div className="space-y-1.5">
              <label
                htmlFor="announcement-body"
                className="block text-xs font-bold uppercase tracking-wider text-slate-700"
              >
                Message *
              </label>
              <textarea
                id="announcement-body"
                rows={6}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Write clear details, timings, or action items for recipients..."
                className="w-full px-3.5 py-3 rounded-xl bg-white border border-slate-300 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#2B82C9] focus:ring-1 focus:ring-[#2B82C9] leading-relaxed"
              />
            </div>

            {/* 5. Email Delivery & Submit Row */}
            <div className="pt-4 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <label className="flex items-start gap-2.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={sendEmail}
                  onChange={(e) => setSendEmail(e.target.checked)}
                  className="mt-0.5 w-4 h-4 rounded border-slate-300 text-[#2B82C9] focus:ring-[#2B82C9]"
                />
                <div className="space-y-0.5">
                  <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                    <Mail className="w-3.5 h-3.5 text-[#2B82C9]" />
                    Also send via Email
                  </span>
                  <p className="text-[11px] text-slate-500">
                    {activeRecipientCount} active recipient
                    {activeRecipientCount === 1 ? "" : "s"} will receive an email copy.
                  </p>
                </div>
              </label>

              <div className="flex items-center gap-3 self-end sm:self-auto">
                <button
                  type="button"
                  onClick={() =>
                    confirmNavigation(() => {
                      resetComposer();
                      setActiveTab("feed");
                    })
                  }
                  disabled={isPublishing}
                  className="px-4 py-2.5 rounded-xl text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 transition cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={publishAnnouncement}
                  disabled={isPublishing}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-[#2B82C9] hover:bg-[#1e68a6] shadow-sm transition cursor-pointer disabled:opacity-50"
                >
                  {isPublishing ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Publishing...</span>
                    </>
                  ) : (
                    <>
                      <Send className="w-4 h-4" />
                      <span>
                        Publish Announcement ({activeRecipientCount})
                      </span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ─── Announcements Feed ─── */}
        {activeTab === "feed" && (
          <div className="space-y-4">
            {/* Toolbar: Filter Pills + Search + Mark All Read */}
            <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                {(
                  [
                    { key: "ALL", label: "All" },
                    {
                      key: "UNREAD",
                      label:
                        unreadCount > 0 ? `Unread (${unreadCount})` : "Unread",
                    },
                    { key: "COURSE_UPDATES", label: "Course Updates" },
                    { key: "PLATFORM_WIDE", label: "Platform Wide" },
                  ] as { key: FeedFilter; label: string }[]
                ).map((pill) => (
                  <button
                    key={pill.key}
                    type="button"
                    onClick={() => setFilter(pill.key)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                      filter === pill.key
                        ? "bg-blue-50 border-blue-300 text-blue-700"
                        : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    {pill.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                <div className="relative flex-1 sm:w-64">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search announcements..."
                    className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-[#2B82C9]"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleMarkAllRead}
                  disabled={unreadCount === 0 || isMarkingAll}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 disabled:text-slate-400 disabled:cursor-not-allowed transition cursor-pointer"
                >
                  <CheckCheck className="w-3.5 h-3.5 text-[#2B82C9]" />
                  <span>Mark All Read</span>
                </button>
              </div>
            </div>

            {/* Cards List */}
            {filteredAnnouncements.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center space-y-2 shadow-2xs">
                <Megaphone className="w-8 h-8 text-slate-300 mx-auto" />
                <h3 className="text-sm font-bold text-slate-800">
                  No announcements match your filter
                </h3>
                <p className="text-xs text-slate-500">
                  {announcements.length === 0
                    ? "Important updates from instructors and academy administrators will appear here."
                    : "Try switching filter tabs or clearing your search query."}
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {filteredAnnouncements.map((item) => {
                  const priorityMeta = getPriorityMeta(item.priority);
                  const isExpanded = expandedId === item.id;
                  const showDelete = canDeleteAnnouncement(item);

                  return (
                    <div
                      key={item.id}
                      className={`rounded-2xl border transition-all shadow-2xs overflow-hidden ${
                        !item.isRead
                          ? "bg-white border-blue-300 ring-1 ring-blue-100"
                          : "bg-white border-slate-200"
                      }`}
                    >
                      <div
                        onClick={() => handleCardClick(item)}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            handleCardClick(item);
                          }
                        }}
                        className="p-5 cursor-pointer hover:bg-slate-50/60 transition-colors"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                          <div className="space-y-2 min-w-0 flex-1">
                            {/* Badges Row */}
                            <div className="flex flex-wrap items-center gap-2">
                              {!item.isRead && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#2B82C9] text-white">
                                  Unread
                                </span>
                              )}
                              <span
                                className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border ${priorityMeta.badgeClass}`}
                              >
                                {priorityMeta.label}
                              </span>

                              {item.audienceType === "SPECIFIC_COURSE" ? (
                                item.targetCourses.length > 0 ? (
                                  item.targetCourses.map((c) => (
                                    <span
                                      key={c.id}
                                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 text-amber-800 border border-amber-200"
                                    >
                                      <BookOpen className="w-3 h-3" />
                                      {c.code}: {c.title}
                                    </span>
                                  ))
                                ) : (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                                    Course Update
                                  </span>
                                )
                              ) : (
                                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-700 border border-slate-200">
                                  {item.audienceType === "ALL_USERS"
                                    ? "All Users"
                                    : item.audienceType === "ALL_STUDENTS"
                                    ? "All Students"
                                    : "Staff Only"}
                                </span>
                              )}
                            </div>

                            {/* Title */}
                            <h3 className="text-base font-bold text-slate-900 leading-snug">
                              {item.title}
                            </h3>

                            {/* Snippet / Full Body */}
                            {isExpanded ? (
                              <div className="pt-2 text-sm text-slate-700 whitespace-pre-wrap leading-relaxed">
                                {item.body}
                              </div>
                            ) : (
                              <p className="text-xs sm:text-sm text-slate-600 line-clamp-2 leading-relaxed">
                                {item.body}
                              </p>
                            )}

                            {/* Meta line */}
                            <div className="pt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-500">
                              <span>
                                By{" "}
                                <strong className="text-slate-700">
                                  {item.authorName}
                                </strong>{" "}
                                ({formatRoleLabel(item.authorRole)})
                              </span>
                              <span className="inline-flex items-center gap-1">
                                <Clock className="w-3 h-3" />
                                {formatDateTime(item.createdAt)}
                              </span>
                              {canCompose && (
                                <span className="font-mono text-slate-500">
                                  {item.recipientCount} recipient
                                  {item.recipientCount === 1 ? "" : "s"}
                                  {item.sendEmail
                                    ? ` · ${item.emailSentCount} emailed`
                                    : ""}
                                </span>
                              )}
                            </div>
                          </div>

                          {/* Right Actions */}
                          <div className="flex items-center gap-2 shrink-0 self-end sm:self-start">
                            {showDelete && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setDeleteError(null);
                                  setDeleteTarget(item);
                                }}
                                className="p-2 rounded-xl text-rose-600 hover:bg-rose-50 border border-transparent hover:border-rose-200 transition cursor-pointer"
                                title="Delete announcement"
                                aria-label={`Delete ${item.title}`}
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                            <span className="p-1.5 rounded-lg text-slate-400">
                              {isExpanded ? (
                                <ChevronUp className="w-4 h-4" />
                              ) : (
                                <ChevronDown className="w-4 h-4" />
                              )}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Unsaved Changes Modal for Composer */}
      <UnsavedChangesModal
        isOpen={isUnsavedModalOpen}
        isSaving={isSavingBeforeLeave}
        saveError={unsavedSaveError}
        saveLabel="Publish & Leave"
        title="You have an unpublished announcement"
        description="If you leave now without publishing, your draft announcement will be lost."
        onSaveAndLeave={handleSaveAndLeave}
        onDiscardAndLeave={handleDiscardAndLeave}
        onCancel={handleCancelModal}
      />

      {/* Stern Permanent Delete Confirmation Modal */}
      <ConfirmDeleteModal
        isOpen={Boolean(deleteTarget)}
        itemName={deleteTarget?.title || "Announcement"}
        title="Delete Announcement Permanently?"
        extraContext={
          deleteTarget && (
            <p className="text-xs text-slate-600">
              Deleting <strong>&ldquo;{deleteTarget.title}&rdquo;</strong> removes it from all recipients&apos; notification feeds immediately.
            </p>
          )
        }
        errorMessage={deleteError}
        isDeleting={isDeleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => {
          if (!isDeleting) {
            setDeleteTarget(null);
            setDeleteError(null);
          }
        }}
      />
    </div>
  );
}
