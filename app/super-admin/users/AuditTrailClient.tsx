"use client";

import { useMemo, useState } from "react";
import {
  Activity,
  LogIn,
  ShieldAlert,
  Clock,
  Search,
  Download,
  BookOpen,
  User,
} from "lucide-react";

export interface SerializedAuditEntry {
  id: string;
  timestamp: string;
  action: string;
  resource: string;
  targetType: string | null;
  targetId: string | null;
  actorName: string | null;
  actorEmail: string | null;
  actorRole: string | null;
  detailsSummary: string;
}

export interface StudentEngagementRow {
  key: string;
  studentName: string;
  studentEmail: string;
  courseTitle: string;
  courseCode: string;
  totalWatchSeconds: number;
  lessonsCompleted: number;
  totalLessons: number;
  lastWatchedAt: string;
}

interface AuditTrailClientProps {
  auditEntries: SerializedAuditEntry[];
  engagementRows: StudentEngagementRow[];
}

type AuditSubTab = "all" | "logins" | "actions" | "engagement";

export function formatWatchDuration(totalSeconds: number): string {
  const secs = Math.max(0, Math.round(totalSeconds));
  const hours = Math.floor(secs / 3600);
  const mins = Math.floor((secs % 3600) / 60);
  const remSecs = secs % 60;

  if (hours > 0) {
    return `${hours}h ${mins}m`;
  }
  if (mins > 0) {
    return `${mins}m ${remSecs}s`;
  }
  return `${remSecs}s`;
}

function getActionBadgeClass(action: string): string {
  if (action === "USER_LOGIN") {
    return "bg-blue-50 text-blue-700 border-blue-200";
  }
  if (action.includes("SUSPENDED") || action.includes("DELETED") || action.includes("REVISION")) {
    return "bg-red-50 text-red-700 border-red-200";
  }
  if (action.includes("PUBLISHED") || action.includes("REACTIVATED") || action.includes("CREATED")) {
    return "bg-emerald-50 text-emerald-700 border-emerald-200";
  }
  return "bg-amber-50 text-amber-700 border-amber-200";
}

function formatActionLabel(action: string): string {
  const labels: Record<string, string> = {
    USER_LOGIN: "User Login",
    COURSE_PUBLISHED: "Course Published",
    COURSE_REVISION_REQUESTED: "Revision Requested",
    COURSE_SUBMITTED: "Submitted for Approval",
    COURSE_SUBMITTED_FOR_APPROVAL: "Submitted for Approval",
    COURSE_CREATED: "Course Created",
    COURSE_UPDATED: "Course Updated",
    COURSE_DELETED: "Course Deleted",
    STAFF_CREATED: "Staff Created",
    STAFF_ROLE_CHANGED: "Role Changed",
    STAFF_ROLE_UPDATED: "Role Changed",
    USER_SUSPENDED: "User Suspended",
    USER_REACTIVATED: "User Reactivated",
    USER_DELETED: "User Deleted",
    LP_CREATED: "LP Created",
    LP_UPDATED: "LP Updated",
    LP_DUPLICATED: "LP Duplicated",
    LP_BULK_DUPLICATED: "LP Bulk Duplicated",
    LP_PUBLISH_TOGGLED: "LP Status Toggled",
    LP_DELETED: "LP Deleted",
    ANNOUNCEMENT_CREATED: "Announcement Sent",
    ANNOUNCEMENT_DELETED: "Announcement Deleted",
  };
  if (labels[action]) return labels[action];

  return action
    .toLowerCase()
    .split("_")
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

function cleanAuditDetails(entry: SerializedAuditEntry): string {
  const raw = (entry.detailsSummary || "").trim();

  if (raw.startsWith("{") && raw.endsWith("}")) {
    try {
      const parsed = JSON.parse(raw) as Record<string, unknown>;
      const title =
        typeof parsed.courseTitle === "string" && parsed.courseTitle.trim()
          ? parsed.courseTitle.trim()
          : typeof parsed.title === "string" && parsed.title.trim()
            ? parsed.title.trim()
            : null;
      if (title) return title;
      if (typeof parsed.slug === "string" && parsed.slug.trim()) {
        return `/lp/${parsed.slug.trim()}`;
      }
      if (typeof parsed.email === "string" && parsed.email.trim()) {
        return parsed.email.trim();
      }
    } catch {
      // Fallback to string stripping below
    }
  }

  const stripped = raw
    .replace(/\s*[•·|]?\s*Feedback:.*$/i, "")
    .replace(/\s*[•·|]?\s*Notes?:.*$/i, "")
    .trim();

  if (entry.action === "COURSE_REVISION_REQUESTED") {
    return stripped || entry.resource;
  }

  return stripped || entry.resource || "—";
}

function formatCompactDateTime(iso: string): string {
  const date = new Date(iso);
  const datePart = date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
  const timePart = date.toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
  });
  return `${datePart} · ${timePart}`;
}

function escapeCsvCell(value: string | number): string {
  return `"${String(value).replace(/"/g, '""')}"`;
}

export default function AuditTrailClient({
  auditEntries,
  engagementRows,
}: AuditTrailClientProps) {
  const [subTab, setSubTab] = useState<AuditSubTab>("all");
  const [searchQuery, setSearchQuery] = useState("");

  const query = searchQuery.trim().toLowerCase();

  const sanitizedEntries = useMemo(
    () =>
      auditEntries.map((entry) => ({
        ...entry,
        cleanDetails: cleanAuditDetails(entry),
        actionLabel: formatActionLabel(entry.action),
      })),
    [auditEntries]
  );

  const loginEntries = useMemo(
    () => sanitizedEntries.filter((entry) => entry.action === "USER_LOGIN"),
    [sanitizedEntries]
  );

  const staffActionEntries = useMemo(
    () => sanitizedEntries.filter((entry) => entry.action !== "USER_LOGIN"),
    [sanitizedEntries]
  );

  const filteredAuditEntries = useMemo(() => {
    const base =
      subTab === "logins"
        ? loginEntries
        : subTab === "actions"
          ? staffActionEntries
          : sanitizedEntries;

    if (!query) return base;

    return base.filter((entry) =>
      [
        entry.action,
        entry.actionLabel,
        entry.resource,
        entry.actorEmail || "",
        entry.actorName || "",
        entry.actorRole || "",
        entry.cleanDetails,
      ]
        .join(" ")
        .toLowerCase()
        .includes(query)
    );
  }, [subTab, sanitizedEntries, loginEntries, staffActionEntries, query]);

  const filteredEngagement = useMemo(() => {
    if (!query) return engagementRows;
    return engagementRows.filter((row) =>
      [
        row.studentName,
        row.studentEmail,
        row.courseTitle,
        row.courseCode,
      ]
        .join(" ")
        .toLowerCase()
        .includes(query)
    );
  }, [engagementRows, query]);

  const handleExportCsv = () => {
    const today = new Date().toISOString().slice(0, 10);
    let csvRows: string[] = [];
    let filename = `subway-audit-trail-${today}.csv`;

    if (subTab === "engagement") {
      filename = `subway-student-watch-time-${today}.csv`;
      const headers = [
        "Student Name",
        "Student Email",
        "Course Code",
        "Course Title",
        "Total Watch Time",
        "Watch Time (Seconds)",
        "Lessons Completed",
        "Total Lessons",
        "Last Watched",
      ];
      csvRows = [
        headers.map(escapeCsvCell).join(","),
        ...filteredEngagement.map((r) =>
          [
            r.studentName,
            r.studentEmail,
            r.courseCode,
            r.courseTitle,
            formatWatchDuration(r.totalWatchSeconds),
            r.totalWatchSeconds,
            r.lessonsCompleted,
            r.totalLessons,
            r.lastWatchedAt
              ? new Date(r.lastWatchedAt).toISOString()
              : "N/A",
          ]
            .map(escapeCsvCell)
            .join(",")
        ),
      ];
    } else {
      const headers = [
        "Timestamp",
        "Action",
        "Actor Email",
        "Actor Name",
        "Actor Role",
        "Details",
      ];
      csvRows = [
        headers.map(escapeCsvCell).join(","),
        ...filteredAuditEntries.map((e) =>
          [
            new Date(e.timestamp).toISOString(),
            e.actionLabel,
            e.actorEmail || "Deleted/System",
            e.actorName || "",
            e.actorRole || "",
            e.cleanDetails,
          ]
            .map(escapeCsvCell)
            .join(",")
        ),
      ];
    }

    const blob = new Blob([csvRows.join("\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Top Control Header */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-sm space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                <Activity className="w-3.5 h-3.5" />
                SUPER ADMIN AUDIT TRAIL
              </span>
              <span className="text-xs text-slate-500 font-mono">
                IMMUTABLE TELEMETRY &amp; GOVERNANCE LOG
              </span>
            </div>
            <h2 className="text-lg font-bold text-slate-900">
              Platform Activity, Authentication &amp; Student Watch Time
            </h2>
            <p className="text-xs text-slate-500">
              Monitor user logins, staff privilege mutations, curriculum approvals, landing page edits, and real-time learner video engagement.
            </p>
          </div>

          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 shadow-2xs transition cursor-pointer self-start lg:self-auto shrink-0"
          >
            <Download className="w-4 h-4 text-[#2B82C9]" />
            <span>Export Audit CSV</span>
          </button>
        </div>

        {/* Filter Pills + Search */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pt-3 border-t border-slate-200">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSubTab("all")}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition cursor-pointer ${subTab === "all"
                  ? "bg-amber-50 text-amber-800 border-amber-300"
                  : "bg-white text-slate-600 hover:bg-slate-100 border-slate-200"
                }`}
            >
              <Activity className="w-3.5 h-3.5" />
              <span>All Activity</span>
              <span className="px-1.5 py-0.5 rounded-full text-[10px] font-mono bg-slate-100 text-slate-700 border border-slate-200">
                {sanitizedEntries.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setSubTab("logins")}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition cursor-pointer ${subTab === "logins"
                  ? "bg-blue-50 text-blue-700 border-blue-300"
                  : "bg-white text-slate-600 hover:bg-slate-100 border-slate-200"
                }`}
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>Logins</span>
              <span className="px-1.5 py-0.5 rounded-full text-[10px] font-mono bg-slate-100 text-slate-700 border border-slate-200">
                {loginEntries.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setSubTab("actions")}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition cursor-pointer ${subTab === "actions"
                  ? "bg-emerald-50 text-emerald-700 border-emerald-300"
                  : "bg-white text-slate-600 hover:bg-slate-100 border-slate-200"
                }`}
            >
              <ShieldAlert className="w-3.5 h-3.5" />
              <span>Admin &amp; Staff Actions</span>
              <span className="px-1.5 py-0.5 rounded-full text-[10px] font-mono bg-slate-100 text-slate-700 border border-slate-200">
                {staffActionEntries.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setSubTab("engagement")}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition cursor-pointer ${subTab === "engagement"
                  ? "bg-indigo-50 text-indigo-700 border-indigo-300"
                  : "bg-white text-slate-600 hover:bg-slate-100 border-slate-200"
                }`}
            >
              <Clock className="w-3.5 h-3.5" />
              <span>Student Watch Time &amp; Engagement</span>
              <span className="px-1.5 py-0.5 rounded-full text-[10px] font-mono bg-slate-100 text-slate-700 border border-slate-200">
                {engagementRows.length}
              </span>
            </button>
          </div>

          <div className="relative w-full md:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                subTab === "engagement"
                  ? "Search student or course..."
                  : "Search email, action, or title..."
              }
              className="w-full pl-10 pr-4 py-2 bg-white border border-slate-300 rounded-xl text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
            />
          </div>
        </div>
      </div>

      {/* Table Content */}
      {subTab === "engagement" ? (
        <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Student Course Watch Time &amp; Engagement
              </h3>
              <p className="text-xs text-slate-500">
                Aggregated active classroom viewing duration and lesson completion per learner &amp; course.
              </p>
            </div>
            <span className="text-xs font-mono text-indigo-700 bg-indigo-50 border border-indigo-200 px-3 py-1 rounded-lg">
              {filteredEngagement.length} {filteredEngagement.length === 1 ? "Record" : "Records"}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                <tr>
                  <th scope="col" className="px-3 py-3">Student Name</th>
                  <th scope="col" className="px-3 py-3">Email</th>
                  <th scope="col" className="px-3 py-3">Course</th>
                  <th scope="col" className="px-3 py-3 whitespace-nowrap">Watch Time</th>
                  <th scope="col" className="px-3 py-3 whitespace-nowrap">Completed</th>
                  <th scope="col" className="px-3 py-3 whitespace-nowrap">Last Watched</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white font-normal">
                {filteredEngagement.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-3 py-12 text-center text-slate-500">
                      No watch-time telemetry recorded matching your filter yet.
                    </td>
                  </tr>
                ) : (
                  filteredEngagement.map((row) => (
                    <tr key={row.key} className="hover:bg-slate-50 transition-colors">
                      <td className="px-3 py-3 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <div className="w-7 h-7 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 text-xs font-bold flex items-center justify-center uppercase shrink-0">
                            {row.studentName.charAt(0)}
                          </div>
                          <span className="font-medium text-slate-900 text-xs truncate max-w-[150px]" title={row.studentName}>
                            {row.studentName}
                          </span>
                        </div>
                      </td>

                      <td className="px-3 py-3 whitespace-nowrap text-xs text-slate-600">
                        <span className="block truncate max-w-[190px]" title={row.studentEmail}>
                          {row.studentEmail}
                        </span>
                      </td>

                      <td className="px-3 py-3">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200 shrink-0">
                            {row.courseCode}
                          </span>
                          <span className="text-xs font-medium text-slate-800 whitespace-normal break-words">
                            {row.courseTitle}
                          </span>
                        </div>
                      </td>

                      <td className="px-3 py-3 whitespace-nowrap font-mono font-bold text-emerald-700 text-xs">
                        {formatWatchDuration(row.totalWatchSeconds)}
                      </td>

                      <td className="px-3 py-3 whitespace-nowrap text-xs text-slate-700">
                        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg bg-slate-100 border border-slate-200 font-mono">
                          <BookOpen className="w-3 h-3 text-[#2B82C9]" />
                          {row.lessonsCompleted}
                          {row.totalLessons > 0 ? ` / ${row.totalLessons}` : ""}
                        </span>
                      </td>

                      <td className="px-3 py-3 whitespace-nowrap text-xs text-slate-500 font-mono">
                        {row.lastWatchedAt ? formatCompactDateTime(row.lastWatchedAt) : "N/A"}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                {subTab === "logins"
                  ? "Authentication & Login History"
                  : subTab === "actions"
                    ? "Administrative & Staff Action Log"
                    : "Chronological Activity Stream"}
              </h3>
              <p className="text-xs text-slate-500">
                Showing up to 300 most recent events recorded by the platform governance ledger.
              </p>
            </div>
            <span className="text-xs font-mono text-slate-700 bg-slate-100 px-3 py-1 rounded-lg border border-slate-200">
              {filteredAuditEntries.length}{" "}
              {filteredAuditEntries.length === 1 ? "Event" : "Events"}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                <tr>
                  <th scope="col" className="px-3 py-3">Date &amp; Time</th>
                  <th scope="col" className="px-3 py-3">Actor / User</th>
                  <th scope="col" className="px-3 py-3">Role</th>
                  <th scope="col" className="px-3 py-3">Action</th>
                  <th scope="col" className="px-3 py-3">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white font-normal">
                {filteredAuditEntries.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-3 py-12 text-center text-slate-500">
                      No audit events found matching your filter.
                    </td>
                  </tr>
                ) : (
                  filteredAuditEntries.map((entry) => (
                    <tr key={entry.id} className="hover:bg-slate-50 transition-colors">
                      <td className="px-3 py-3 whitespace-nowrap text-xs text-slate-500 font-mono">
                        {formatCompactDateTime(entry.timestamp)}
                      </td>

                      <td className="px-3 py-3 whitespace-nowrap">
                        <div className="flex items-center gap-2 min-w-0 max-w-[220px]">
                          <User className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <div className="min-w-0">
                            <div
                              className="text-xs font-medium text-slate-900 truncate"
                              title={entry.actorEmail || "Deleted User"}
                            >
                              {entry.actorEmail || "Deleted User"}
                            </div>
                            {entry.actorName && (
                              <div
                                className="text-[11px] text-slate-500 truncate"
                                title={entry.actorName}
                              >
                                {entry.actorName}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>

                      <td className="px-3 py-3 whitespace-nowrap">
                        <span className="px-2 py-0.5 rounded-md text-[11px] font-mono bg-slate-100 border border-slate-200 text-slate-700 whitespace-nowrap">
                          {entry.actorRole || "UNKNOWN"}
                        </span>
                      </td>

                      <td className="px-3 py-3 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border whitespace-nowrap ${getActionBadgeClass(
                            entry.action
                          )}`}
                        >
                          {entry.actionLabel}
                        </span>
                      </td>

                      <td
                        className="px-3 py-3 text-xs text-slate-700 whitespace-normal break-words"
                        title={
                          entry.targetId
                            ? `${entry.resource} (${entry.targetId})`
                            : entry.resource
                        }
                      >
                        {entry.cleanDetails}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
