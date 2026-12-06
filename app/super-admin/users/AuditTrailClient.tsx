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
    return "bg-sky-500/10 text-sky-400 border-sky-500/30";
  }
  if (action.includes("SUSPENDED") || action.includes("DELETED") || action.includes("REVISION")) {
    return "bg-rose-500/10 text-rose-400 border-rose-500/30";
  }
  if (action.includes("PUBLISHED") || action.includes("REACTIVATED") || action.includes("CREATED")) {
    return "bg-emerald-500/10 text-emerald-400 border-emerald-500/30";
  }
  return "bg-amber-500/10 text-amber-400 border-amber-500/30";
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

  const loginEntries = useMemo(
    () => auditEntries.filter((entry) => entry.action === "USER_LOGIN"),
    [auditEntries]
  );

  const staffActionEntries = useMemo(
    () => auditEntries.filter((entry) => entry.action !== "USER_LOGIN"),
    [auditEntries]
  );

  const filteredAuditEntries = useMemo(() => {
    const base =
      subTab === "logins"
        ? loginEntries
        : subTab === "actions"
        ? staffActionEntries
        : auditEntries;

    if (!query) return base;

    return base.filter((entry) =>
      [
        entry.action,
        entry.resource,
        entry.actorEmail || "",
        entry.actorName || "",
        entry.actorRole || "",
        entry.detailsSummary,
      ]
        .join(" ")
        .toLowerCase()
        .includes(query)
    );
  }, [subTab, auditEntries, loginEntries, staffActionEntries, query]);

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
        "Resource",
        "Details",
      ];
      csvRows = [
        headers.map(escapeCsvCell).join(","),
        ...filteredAuditEntries.map((e) =>
          [
            new Date(e.timestamp).toISOString(),
            e.action,
            e.actorEmail || "Deleted/System",
            e.actorName || "",
            e.actorRole || "",
            e.resource,
            e.detailsSummary,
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
      <div className="bg-[#0b1528] border border-slate-800 rounded-2xl p-6 shadow-xl space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-500/10 text-amber-400 border border-amber-500/20">
                <Activity className="w-3.5 h-3.5" />
                SUPER ADMIN AUDIT TRAIL
              </span>
              <span className="text-xs text-slate-500 font-mono">
                IMMUTABLE TELEMETRY &amp; GOVERNANCE LOG
              </span>
            </div>
            <h2 className="text-lg font-bold text-white">
              Platform Activity, Authentication &amp; Student Watch Time
            </h2>
            <p className="text-xs text-slate-400">
              Monitor user logins, staff privilege mutations, curriculum approvals, landing page edits, and real-time learner video engagement.
            </p>
          </div>

          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700 transition cursor-pointer self-start lg:self-auto shrink-0"
          >
            <Download className="w-4 h-4 text-amber-400" />
            <span>Export Audit CSV</span>
          </button>
        </div>

        {/* Filter Pills + Search */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pt-2 border-t border-slate-800/80">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSubTab("all")}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                subTab === "all"
                  ? "bg-amber-500/10 text-amber-400 border-amber-500/30"
                  : "bg-[#070e1b] text-slate-400 hover:text-white border-slate-800"
              }`}
            >
              <Activity className="w-3.5 h-3.5" />
              <span>All Activity</span>
              <span className="px-1.5 py-0.5 rounded-full text-[10px] font-mono bg-slate-800 text-slate-300">
                {auditEntries.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setSubTab("logins")}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                subTab === "logins"
                  ? "bg-sky-500/10 text-sky-400 border-sky-500/30"
                  : "bg-[#070e1b] text-slate-400 hover:text-white border-slate-800"
              }`}
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>Logins</span>
              <span className="px-1.5 py-0.5 rounded-full text-[10px] font-mono bg-slate-800 text-slate-300">
                {loginEntries.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setSubTab("actions")}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                subTab === "actions"
                  ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/30"
                  : "bg-[#070e1b] text-slate-400 hover:text-white border-slate-800"
              }`}
            >
              <ShieldAlert className="w-3.5 h-3.5" />
              <span>Admin &amp; Staff Actions</span>
              <span className="px-1.5 py-0.5 rounded-full text-[10px] font-mono bg-slate-800 text-slate-300">
                {staffActionEntries.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setSubTab("engagement")}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                subTab === "engagement"
                  ? "bg-indigo-500/10 text-indigo-400 border-indigo-500/30"
                  : "bg-[#070e1b] text-slate-400 hover:text-white border-slate-800"
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              <span>Student Watch Time &amp; Engagement</span>
              <span className="px-1.5 py-0.5 rounded-full text-[10px] font-mono bg-slate-800 text-slate-300">
                {engagementRows.length}
              </span>
            </button>
          </div>

          <div className="relative w-full md:w-72">
            <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                subTab === "engagement"
                  ? "Search student or course..."
                  : "Search email, action, or resource..."
              }
              className="w-full pl-10 pr-4 py-2 bg-[#070e1b] border border-slate-700/80 rounded-xl text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </div>
        </div>
      </div>

      {/* Table Content */}
      {subTab === "engagement" ? (
        <div className="bg-[#0b1528] border border-slate-800 rounded-2xl shadow-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-white">
                Student Course Watch Time &amp; Engagement
              </h3>
              <p className="text-xs text-slate-400">
                Aggregated active classroom viewing duration and lesson completion per learner &amp; course.
              </p>
            </div>
            <span className="text-xs font-mono text-indigo-400 bg-indigo-500/10 border border-indigo-500/20 px-3 py-1 rounded-lg">
              {filteredEngagement.length} {filteredEngagement.length === 1 ? "Record" : "Records"}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#070e1b]/80 border-b border-slate-800 text-xs font-semibold text-slate-400 uppercase tracking-wider">
                <tr>
                  <th scope="col" className="px-6 py-3.5">Student Name</th>
                  <th scope="col" className="px-6 py-3.5">Email</th>
                  <th scope="col" className="px-6 py-3.5">Course</th>
                  <th scope="col" className="px-6 py-3.5">Total Watch Time</th>
                  <th scope="col" className="px-6 py-3.5">Lessons Completed</th>
                  <th scope="col" className="px-6 py-3.5">Last Watched</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 font-normal">
                {filteredEngagement.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-12 text-center text-slate-500">
                      No watch-time telemetry recorded matching your filter yet.
                    </td>
                  </tr>
                ) : (
                  filteredEngagement.map((row) => (
                    <tr key={row.key} className="hover:bg-slate-800/30 transition-colors">
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center gap-2.5">
                          <div className="w-7 h-7 rounded-full bg-indigo-500/10 border border-indigo-500/30 text-indigo-400 text-xs font-bold flex items-center justify-center uppercase">
                            {row.studentName.charAt(0)}
                          </div>
                          <span className="font-medium text-white">
                            {row.studentName}
                          </span>
                        </div>
                      </td>

                      <td className="px-6 py-4 whitespace-nowrap text-xs text-slate-300">
                        {row.studentEmail}
                      </td>

                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded bg-slate-900 text-amber-400 border border-slate-800">
                            {row.courseCode}
                          </span>
                          <span className="text-xs font-medium text-slate-200 max-w-xs truncate">
                            {row.courseTitle}
                          </span>
                        </div>
                      </td>

                      <td className="px-6 py-4 whitespace-nowrap font-mono font-bold text-emerald-400 text-xs">
                        {formatWatchDuration(row.totalWatchSeconds)}
                      </td>

                      <td className="px-6 py-4 whitespace-nowrap text-xs text-slate-300">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg bg-slate-900 border border-slate-800 font-mono">
                          <BookOpen className="w-3 h-3 text-sky-400" />
                          {row.lessonsCompleted}
                          {row.totalLessons > 0 ? ` / ${row.totalLessons}` : ""}
                        </span>
                      </td>

                      <td className="px-6 py-4 whitespace-nowrap text-xs text-slate-400">
                        {row.lastWatchedAt
                          ? new Date(row.lastWatchedAt).toLocaleString("en-US", {
                              year: "numeric",
                              month: "short",
                              day: "numeric",
                              hour: "2-digit",
                              minute: "2-digit",
                            })
                          : "N/A"}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="bg-[#0b1528] border border-slate-800 rounded-2xl shadow-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-white">
                {subTab === "logins"
                  ? "Authentication & Login History"
                  : subTab === "actions"
                  ? "Administrative & Staff Action Log"
                  : "Chronological Activity Stream"}
              </h3>
              <p className="text-xs text-slate-400">
                Showing up to 300 most recent events recorded by the platform governance ledger.
              </p>
            </div>
            <span className="text-xs font-mono text-slate-400 bg-slate-900 px-3 py-1 rounded-lg border border-slate-800">
              {filteredAuditEntries.length}{" "}
              {filteredAuditEntries.length === 1 ? "Event" : "Events"}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#070e1b]/80 border-b border-slate-800 text-xs font-semibold text-slate-400 uppercase tracking-wider">
                <tr>
                  <th scope="col" className="px-6 py-3.5">Date &amp; Time</th>
                  <th scope="col" className="px-6 py-3.5">Actor / User</th>
                  <th scope="col" className="px-6 py-3.5">Role</th>
                  <th scope="col" className="px-6 py-3.5">Action</th>
                  <th scope="col" className="px-6 py-3.5">Target / Resource</th>
                  <th scope="col" className="px-6 py-3.5">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 font-normal">
                {filteredAuditEntries.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-12 text-center text-slate-500">
                      No audit events found matching your filter.
                    </td>
                  </tr>
                ) : (
                  filteredAuditEntries.map((entry) => (
                    <tr key={entry.id} className="hover:bg-slate-800/30 transition-colors">
                      <td className="px-6 py-4 whitespace-nowrap text-xs text-slate-400 font-mono">
                        {new Date(entry.timestamp).toLocaleString("en-US", {
                          year: "numeric",
                          month: "short",
                          day: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </td>

                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <User className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                          <div>
                            <div className="text-xs font-medium text-white">
                              {entry.actorEmail || "Deleted User"}
                            </div>
                            {entry.actorName && (
                              <div className="text-[11px] text-slate-400">
                                {entry.actorName}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>

                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className="px-2 py-0.5 rounded-md text-[11px] font-mono bg-slate-900 border border-slate-800 text-slate-300">
                          {entry.actorRole || "UNKNOWN"}
                        </span>
                      </td>

                      <td className="px-6 py-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-mono font-semibold border ${getActionBadgeClass(
                            entry.action
                          )}`}
                        >
                          {entry.action}
                        </span>
                      </td>

                      <td className="px-6 py-4 whitespace-nowrap text-xs font-mono text-slate-200">
                        {entry.resource}
                      </td>

                      <td className="px-6 py-4 text-xs text-slate-400 max-w-md truncate" title={entry.detailsSummary}>
                        {entry.detailsSummary}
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

