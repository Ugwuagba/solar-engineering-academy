"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Role } from "@prisma/client";
import {
  BookOpen,
  Calendar,
  Clock,
  ShieldCheck,
  Ban,
  CheckCircle2,
  Trash2,
  AlertTriangle,
  Loader2,
  X,
  AlertCircle,
} from "lucide-react";
import {
  updateStaffRole,
  toggleUserSuspension,
  deleteStaffAccount,
} from "../actions/user-actions";

export interface StaffDirectoryUser {
  id: string;
  name: string | null;
  email: string;
  role: string;
  isSuspended: boolean;
  suspendedReason: string | null;
  lastLoginAt: string | null;
  createdAt: string;
  courseCount: number;
}

interface StaffDirectoryClientProps {
  staffUsers: StaffDirectoryUser[];
  currentUserId: string;
}

function getRoleBadge(roleStr: string) {
  if (roleStr === "SUPER_ADMIN") {
    return {
      styles: "bg-amber-500/10 text-amber-400 border-amber-500/30",
      label: "SUPER ADMIN",
    };
  }
  if (roleStr === "PROGRAM_ADMIN") {
    return {
      styles: "bg-sky-500/10 text-sky-400 border-sky-500/30",
      label: "PROGRAM ADMIN",
    };
  }
  if (roleStr === "INSTRUCTOR") {
    return {
      styles: "bg-emerald-500/10 text-emerald-400 border-emerald-500/30",
      label: "INSTRUCTOR",
    };
  }
  if (roleStr === "ADMIN") {
    return {
      styles: "bg-orange-500/10 text-orange-400 border-orange-500/30",
      label: "ADMIN",
    };
  }
  if (roleStr === "LP_EDITOR") {
    return {
      styles: "bg-purple-500/10 text-purple-400 border-purple-500/30",
      label: "LP EDITOR",
    };
  }
  return {
    styles: "bg-slate-800 text-slate-300 border-slate-700",
    label: roleStr,
  };
}

function formatDateTime(iso: string | null): string {
  if (!iso) return "Never";
  return new Date(iso).toLocaleString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function StaffDirectoryClient({
  staffUsers,
  currentUserId,
}: StaffDirectoryClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [busyUserId, setBusyUserId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const [suspendModal, setSuspendModal] = useState<{
    user: StaffDirectoryUser;
    targetSuspend: boolean;
  } | null>(null);
  const [suspendReason, setSuspendReason] = useState("");

  const [deleteModalUser, setDeleteModalUser] =
    useState<StaffDirectoryUser | null>(null);

  const handleRoleChange = (user: StaffDirectoryUser, nextRole: string) => {
    if (!nextRole || nextRole === user.role) return;
    setFeedback(null);
    setBusyUserId(user.id);

    startTransition(async () => {
      const res = await updateStaffRole(user.id, nextRole as Role);
      setBusyUserId(null);
      if (res.success) {
        setFeedback({
          type: "success",
          text: res.message || `Updated role for ${user.email}.`,
        });
        router.refresh();
      } else {
        setFeedback({
          type: "error",
          text: res.error || "Failed to update role.",
        });
      }
    });
  };

  const handleConfirmSuspension = () => {
    if (!suspendModal) return;
    const { user, targetSuspend } = suspendModal;
    setFeedback(null);
    setBusyUserId(user.id);

    startTransition(async () => {
      const res = await toggleUserSuspension(
        user.id,
        targetSuspend,
        targetSuspend ? suspendReason : undefined
      );
      setBusyUserId(null);
      setSuspendModal(null);
      setSuspendReason("");
      if (res.success) {
        setFeedback({
          type: "success",
          text: res.message || "User status updated.",
        });
        router.refresh();
      } else {
        setFeedback({
          type: "error",
          text: res.error || "Failed to update user status.",
        });
      }
    });
  };

  const handleConfirmDelete = () => {
    if (!deleteModalUser) return;
    const target = deleteModalUser;
    setFeedback(null);
    setBusyUserId(target.id);

    startTransition(async () => {
      const res = await deleteStaffAccount(target.id);
      setBusyUserId(null);
      setDeleteModalUser(null);
      if (res.success) {
        setFeedback({
          type: "success",
          text: res.message || `Deleted ${target.email}.`,
        });
        router.refresh();
      } else {
        setFeedback({
          type: "error",
          text: res.error || "Failed to delete staff account.",
        });
      }
    });
  };

  return (
    <div className="bg-[#0b1528] border border-slate-800 rounded-2xl shadow-xl overflow-hidden">
      <div className="px-6 py-4 border-b border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-white">
            Staff &amp; Administrative Directory
          </h2>
          <p className="text-xs text-slate-400">
            Showing active and suspended platform administrators, program coordinators, LP editors, and instructors.
          </p>
        </div>
        <span className="text-xs font-mono text-slate-400 bg-slate-900 px-3 py-1 rounded-lg border border-slate-800 self-start sm:self-auto">
          {staffUsers.length} {staffUsers.length === 1 ? "Staff Member" : "Staff Members"}
        </span>
      </div>

      {feedback && (
        <div
          className={`mx-6 mt-4 px-4 py-2.5 rounded-xl border text-xs font-medium flex items-center justify-between gap-2 ${
            feedback.type === "success"
              ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
              : "bg-rose-500/10 border-rose-500/30 text-rose-300"
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === "success" ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
            )}
            <span>{feedback.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <div className="overflow-x-auto mt-2">
        <table className="w-full text-left text-sm">
          <thead className="bg-[#070e1b]/80 border-b border-slate-800 text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
            <tr>
              <th scope="col" className="px-4 py-3">User Email</th>
              <th scope="col" className="px-4 py-3">Role &amp; Status</th>
              <th scope="col" className="px-4 py-3">Courses</th>
              <th scope="col" className="px-4 py-3">Activity</th>
              <th scope="col" className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60 font-normal">
            {staffUsers.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-12 text-center text-slate-500">
                  No staff accounts configured.
                </td>
              </tr>
            ) : (
              staffUsers.map((u) => {
                const { styles: badgeStyles, label: roleLabel } = getRoleBadge(u.role);
                const isSelf = u.id === currentUserId;
                const isRowBusy = isPending && busyUserId === u.id;

                return (
                  <tr key={u.id} className="hover:bg-slate-800/30 transition-colors">
                    {/* Staff Member */}
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-full bg-slate-800 border border-slate-700 text-slate-300 font-semibold text-xs flex items-center justify-center uppercase shrink-0">
                          {u.email.charAt(0)}
                        </div>
                        <div className="min-w-0">
                          <div
                            className="font-medium text-white text-xs sm:text-sm truncate max-w-[210px]"
                            title={u.email}
                          >
                            {u.email}
                          </div>
                          {u.name && (
                            <div
                              className="text-xs text-slate-400 truncate max-w-[210px]"
                              title={u.name}
                            >
                              {u.name}
                            </div>
                          )}
                        </div>
                      </div>
                    </td>

                    {/* Role & Status */}
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <div className="flex flex-col items-start gap-1">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border ${badgeStyles}`}
                        >
                          {roleLabel}
                        </span>
                        {u.isSuspended ? (
                          <span
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-rose-500/10 text-rose-400 border border-rose-500/30"
                            title={u.suspendedReason || "Account suspended"}
                          >
                            <Ban className="w-3 h-3" />
                            Suspended
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                            <CheckCircle2 className="w-3 h-3" />
                            Active
                          </span>
                        )}
                      </div>
                    </td>

                    {/* Courses */}
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      {u.courseCount > 0 ? (
                        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-xs font-semibold whitespace-nowrap">
                          <BookOpen className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            {u.courseCount} {u.courseCount === 1 ? "Course" : "Courses"}
                          </span>
                        </div>
                      ) : (
                        <span className="text-slate-500 text-xs font-mono whitespace-nowrap">
                          0 Courses
                        </span>
                      )}
                    </td>

                    {/* Activity (Last Login + Joined Date stacked) */}
                    <td className="px-4 py-3.5 whitespace-nowrap text-xs text-slate-400">
                      <div className="flex flex-col gap-1">
                        <div className="inline-flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                          <span className={!u.lastLoginAt ? "font-mono text-slate-500" : "text-slate-300"}>
                            Last login: {formatDateTime(u.lastLoginAt)}
                          </span>
                        </div>
                        <div className="inline-flex items-center gap-1.5 text-[11px] text-slate-500">
                          <Calendar className="w-3 h-3 text-slate-600 shrink-0" />
                          <span>
                            Joined{" "}
                            {new Date(u.createdAt).toLocaleDateString("en-US", {
                              year: "numeric",
                              month: "short",
                              day: "numeric",
                            })}
                          </span>
                        </div>
                      </div>
                    </td>

                    {/* Actions */}
                    <td className="px-4 py-3.5 whitespace-nowrap text-right">
                      {isSelf ? (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-amber-500/10 text-amber-400 border border-amber-500/20 whitespace-nowrap">
                          <ShieldCheck className="w-3.5 h-3.5" />
                          Current Session
                        </span>
                      ) : (
                        <div className="inline-flex items-center justify-end gap-1.5 whitespace-nowrap">
                          <select
                            aria-label={`Change role for ${u.email}`}
                            value={u.role}
                            disabled={isRowBusy}
                            onChange={(e) => handleRoleChange(u, e.target.value)}
                            className="px-2 py-1.5 rounded-lg bg-[#070e1b] border border-slate-700 text-xs text-slate-200 focus:outline-none focus:ring-1 focus:ring-amber-500 cursor-pointer disabled:opacity-50"
                          >
                            <option value="PROGRAM_ADMIN">Program Admin</option>
                            <option value="INSTRUCTOR">Instructor</option>
                            <option value="LP_EDITOR">LP Editor</option>
                            <option value="SUPER_ADMIN">Super Admin</option>
                            <option value="LEARNER">Learner</option>
                            {u.role === "ADMIN" && (
                              <option value="ADMIN">Admin (Legacy)</option>
                            )}
                          </select>

                          <button
                            type="button"
                            disabled={isRowBusy}
                            onClick={() => {
                              setSuspendReason("");
                              setSuspendModal({
                                user: u,
                                targetSuspend: !u.isSuspended,
                              });
                            }}
                            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer whitespace-nowrap disabled:opacity-50 ${
                              u.isSuspended
                                ? "bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border-emerald-500/30"
                                : "bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 border-amber-500/30"
                            }`}
                          >
                            {isRowBusy ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : u.isSuspended ? (
                              <CheckCircle2 className="w-3.5 h-3.5" />
                            ) : (
                              <Ban className="w-3.5 h-3.5" />
                            )}
                            <span>{u.isSuspended ? "Reactivate" : "Suspend"}</span>
                          </button>

                          <button
                            type="button"
                            disabled={isRowBusy}
                            onClick={() => setDeleteModalUser(u)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/30 transition cursor-pointer whitespace-nowrap disabled:opacity-50"
                            title={`Delete ${u.email}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Delete</span>
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Suspend / Reactivate Confirmation Modal */}
      {suspendModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs">
          <div
            role="dialog"
            aria-modal="true"
            className="w-full max-w-md bg-[#0b1528] border border-slate-800 rounded-2xl p-6 shadow-2xl space-y-5"
          >
            <div className="flex items-start gap-3">
              <div
                className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${
                  suspendModal.targetSuspend
                    ? "bg-amber-500/10 border-amber-500/30 text-amber-400"
                    : "bg-emerald-500/10 border-emerald-500/30 text-emerald-400"
                }`}
              >
                {suspendModal.targetSuspend ? (
                  <Ban className="w-5 h-5" />
                ) : (
                  <CheckCircle2 className="w-5 h-5" />
                )}
              </div>
              <div>
                <h3 className="text-base font-bold text-white">
                  {suspendModal.targetSuspend
                    ? "Suspend User Account"
                    : "Reactivate User Account"}
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  {suspendModal.user.email}
                </p>
              </div>
            </div>

            {suspendModal.targetSuspend ? (
              <div className="space-y-3">
                <p className="text-xs text-slate-300 leading-relaxed">
                  Suspending this user immediately blocks future sign-ins and revokes active access across all protected portals.
                </p>
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-slate-300">
                    Reason (Optional)
                  </label>
                  <input
                    type="text"
                    value={suspendReason}
                    onChange={(e) => setSuspendReason(e.target.value)}
                    placeholder="e.g., Contract ended / Pending security review"
                    className="w-full px-3.5 py-2 bg-[#070e1b] border border-slate-700 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-300 leading-relaxed">
                Reactivating this account will restore their login access with their assigned role ({suspendModal.user.role}).
              </p>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={isPending}
                onClick={() => {
                  setSuspendModal(null);
                  setSuspendReason("");
                }}
                className="px-4 py-2 rounded-xl border border-slate-700 hover:bg-slate-800 text-xs font-semibold text-slate-300 transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isPending}
                onClick={handleConfirmSuspension}
                className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition cursor-pointer disabled:opacity-60 ${
                  suspendModal.targetSuspend
                    ? "bg-amber-500 hover:bg-amber-400 text-slate-950"
                    : "bg-emerald-500 hover:bg-emerald-400 text-slate-950"
                }`}
              >
                {isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>
                  {suspendModal.targetSuspend
                    ? "Confirm Suspend"
                    : "Confirm Reactivate"}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Permanent Delete Confirmation Modal */}
      {deleteModalUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs">
          <div
            role="dialog"
            aria-modal="true"
            className="w-full max-w-md bg-[#0b1528] border border-rose-500/30 rounded-2xl p-6 shadow-2xl space-y-5"
          >
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white">
                  Permanently Delete Staff Account
                </h3>
                <p className="text-xs text-rose-300 mt-0.5">
                  {deleteModalUser.email} ({deleteModalUser.role})
                </p>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/20 text-xs text-slate-200 leading-relaxed">
              This permanently deletes the account. Any courses owned by this user (
              <strong className="text-white">
                {deleteModalUser.courseCount}{" "}
                {deleteModalUser.courseCount === 1 ? "course" : "courses"}
              </strong>
              ) will be automatically reassigned to your Super Admin account.
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={isPending}
                onClick={() => setDeleteModalUser(null)}
                className="px-4 py-2 rounded-xl border border-slate-700 hover:bg-slate-800 text-xs font-semibold text-slate-300 transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isPending}
                onClick={handleConfirmDelete}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold flex items-center gap-2 transition cursor-pointer disabled:opacity-60"
              >
                {isPending ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Trash2 className="w-3.5 h-3.5" />
                )}
                <span>Permanently Delete</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

