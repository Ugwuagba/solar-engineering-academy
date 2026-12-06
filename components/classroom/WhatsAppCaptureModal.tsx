"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Phone, ShieldCheck, AlertCircle, Loader2 } from "lucide-react";
import { normalizeWhatsAppNumber } from "@/lib/whatsapp";

export default function WhatsAppCaptureModal() {
  const router = useRouter();
  const [whatsappNumber, setWhatsappNumber] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [completed, setCompleted] = useState(false);

  if (completed) {
    return null;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const normalized = normalizeWhatsAppNumber(whatsappNumber);
    if (!normalized) {
      setError(
        "Please enter a valid WhatsApp number (e.g. 0803 123 4567 or +234 803 123 4567)."
      );
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/user/whatsapp", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ whatsappNumber: normalized }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Failed to save your WhatsApp number.");
        setSaving(false);
        return;
      }

      setCompleted(true);
      router.refresh();
    } catch {
      setError("Network error while saving your WhatsApp number. Please try again.");
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="whatsapp-profile-title"
    >
      <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden">
        <div className="h-1.5 bg-gradient-to-r from-[#2B82C9] via-sky-500 to-emerald-500" />
        <div className="p-6 sm:p-8 space-y-5">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center shrink-0">
              <Phone className="w-5 h-5" />
            </div>
            <div>
              <span className="inline-flex items-center gap-1 text-[10px] font-mono font-bold uppercase tracking-wider text-[#2B82C9]">
                <ShieldCheck className="w-3.5 h-3.5" />
                One-Time Profile Step
              </span>
              <h2
                id="whatsapp-profile-title"
                className="text-lg font-black text-slate-900 mt-0.5 leading-snug"
              >
                Complete Your Profile — Add WhatsApp Number
              </h2>
            </div>
          </div>

          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
            Add your active WhatsApp number so our team can share class updates and direct support.
          </p>

          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="dashboard-whatsapp-input"
                className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5"
              >
                WhatsApp Number <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="dashboard-whatsapp-input"
                  type="tel"
                  required
                  autoFocus
                  value={whatsappNumber}
                  onChange={(e) => setWhatsappNumber(e.target.value)}
                  disabled={saving}
                  placeholder="0803 123 4567 or +234 803 123 4567"
                  className="w-full pl-10 pr-4 py-2.5 text-sm rounded-xl bg-slate-50 border border-slate-300 text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#2B82C9] focus:ring-2 focus:ring-[#2B82C9]/20 transition disabled:opacity-60"
                />
              </div>
              <p className="text-[11px] text-slate-500 mt-1.5">
                Used for course onboarding, class updates, and direct support.
              </p>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="w-full py-3 px-4 rounded-xl bg-[#2B82C9] hover:bg-[#226ba8] text-white font-bold text-sm shadow-md shadow-blue-500/20 flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-60"
            >
              {saving ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Saving WhatsApp Number...</span>
                </>
              ) : (
                <span>Save &amp; Continue to Classroom</span>
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

