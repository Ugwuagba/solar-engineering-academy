"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2, Lock } from "lucide-react";
import { deleteInstructorCourse } from "./actions/course-actions";
import ConfirmDeleteModal from "@/components/ui/ConfirmDeleteModal";

interface DeleteCourseButtonProps {
  courseId: string;
  courseTitle: string;
  isApproved?: boolean;
}

export default function DeleteCourseButton({
  courseId,
  courseTitle,
  isApproved = false,
}: DeleteCourseButtonProps) {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // If approved by administrator, render muted disabled lock badge
  if (isApproved) {
    return (
      <span
        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-100 text-slate-500 text-xs font-semibold border border-slate-200 cursor-not-allowed select-none"
        title="Course deletion is disabled after admin approval"
      >
        <Lock className="w-3.5 h-3.5 text-slate-400" />
        <span>Approved • Locked</span>
      </span>
    );
  }

  const handleDelete = async () => {
    setIsDeleting(true);
    setErrorMessage(null);

    try {
      const res = await deleteInstructorCourse(courseId);

      if (!res.success) {
        setErrorMessage(res.error || "Failed to delete course.");
        setIsDeleting(false);
        return;
      }

      setIsOpen(false);
      setIsDeleting(false);
      router.refresh();
    } catch (err: any) {
      setErrorMessage(err?.message || "An unexpected error occurred.");
      setIsDeleting(false);
    }
  };

  return (
    <>
      {/* Trigger Button */}
      <button
        type="button"
        onClick={() => {
          setErrorMessage(null);
          setIsOpen(true);
        }}
        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white hover:bg-rose-50 text-slate-600 hover:text-rose-600 font-semibold text-xs border border-slate-300 hover:border-rose-300 transition cursor-pointer"
        title="Delete course draft"
      >
        <Trash2 className="w-3.5 h-3.5" />
        <span>Delete</span>
      </button>

      <ConfirmDeleteModal
        isOpen={isOpen}
        itemName={courseTitle}
        extraContext={
          <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
            <span className="text-[11px] font-mono uppercase text-slate-500 block">
              Target Course
            </span>
            <span className="text-sm font-semibold text-slate-900 truncate block">
              {courseTitle}
            </span>
          </div>
        }
        errorMessage={errorMessage}
        isDeleting={isDeleting}
        onConfirm={handleDelete}
        onCancel={() => {
          if (!isDeleting) setIsOpen(false);
        }}
      />
    </>
  );
}

