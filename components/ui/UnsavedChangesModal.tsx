"use client";

import { AlertTriangle, Loader2, Save } from "lucide-react";

interface UnsavedChangesModalProps {
  isOpen: boolean;
  isSaving?: boolean;
  saveError?: string | null;
  canSave?: boolean;
  saveLabel?: string;
  title?: string;
  description?: string;
  onSaveAndLeave?: () => Promise<void> | void;
  onDiscardAndLeave: () => void;
  onCancel: () => void;
}

/**
 * Reusable Light Mode modal warning users before leaving a dirty form with unsaved edits.
 */
export default function UnsavedChangesModal({
  isOpen,
  isSaving = false,
  saveError = null,
  canSave = true,
  saveLabel = "Save & Leave",
  title = "You have unsaved changes",
  description = "If you leave now without saving, your recent edits will be lost.",
  onSaveAndLeave,
  onDiscardAndLeave,
  onCancel,
}: UnsavedChangesModalProps) {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-in fade-in duration-150"
      onClick={() => {
        if (!isSaving) onCancel();
      }}
    >
      <div
        className="w-full max-w-md bg-white border border-slate-200 rounded-2xl p-6 shadow-xl text-slate-900 space-y-5 relative"
        role="dialog"
        aria-modal="true"
        aria-labelledby="unsaved-changes-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <h3 id="unsaved-changes-title" className="text-base font-bold text-slate-900">
              {title}
            </h3>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              {description}
            </p>
          </div>
        </div>

        {saveError && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <span className="leading-relaxed">{saveError}</span>
          </div>
        )}

        <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2.5 pt-3 border-t border-slate-200">
          <button
            type="button"
            onClick={onCancel}
            disabled={isSaving}
            className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-700 hover:text-slate-900 bg-white hover:bg-slate-50 border border-slate-300 transition cursor-pointer disabled:opacity-50"
          >
            Cancel
          </button>

          <button
            type="button"
            onClick={onDiscardAndLeave}
            disabled={isSaving}
            className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 shadow-xs transition cursor-pointer disabled:opacity-50"
          >
            Discard Changes
          </button>

          {canSave && onSaveAndLeave && (
            <button
              type="button"
              onClick={onSaveAndLeave}
              disabled={isSaving}
              className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-[#2B82C9] hover:bg-[#1e68a6] shadow-xs transition flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {isSaving ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Saving...</span>
                </>
              ) : (
                <>
                  <Save className="w-3.5 h-3.5" />
                  <span>{saveLabel}</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

