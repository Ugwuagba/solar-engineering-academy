"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import Link from "next/link";
import { Play, Loader2, Clock, Zap, Share2, CheckCircle, ArrowRight } from "lucide-react";
import { SeedCourse } from "@/lib/seed-data";
import VideoPreviewModal from "./VideoPreviewModal";

export default function EnrollmentWidget({
  course,
  isEnrolled = false,
}: {
  course: SeedCourse;
  isEnrolled?: boolean;
}) {
  const router = useRouter();
  const { data: session, status: authStatus } = useSession();
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const [alreadyEnrolledOverride, setAlreadyEnrolledOverride] = useState(false);

  const enrolled = Boolean(isEnrolled || alreadyEnrolledOverride);

  useEffect(() => {
    const handleScroll = () => {
      if (window.innerWidth >= 1024 && window.scrollY > 480) {
        setIsScrolled(true);
      } else {
        setIsScrolled(false);
      }
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const handleEnroll = async () => {
    if (authStatus === "loading") return;

    // 1. If unauthenticated, redirect to login with return path
    if (!session?.user) {
      router.push(`/login?redirect=/courses/${course.slug}`);
      return;
    }

    try {
      setIsProcessing(true);
      setErrorMessage(null);

      // 2. Initialize Flutterwave payment transaction
      const res = await fetch("/api/payments/flutterwave/initialize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          courseId: course.id || course.code,
          courseSlug: course.slug,
          amount: course.price !== undefined ? Number(course.price) : 5000,
          email: session.user.email,
          name: session.user.name,
          userId: session.user.id,
        }),
      });

      const data = await res.json().catch(() => null);

      if (res.status === 409 && data?.alreadyEnrolled) {
        setAlreadyEnrolledOverride(true);
        setIsProcessing(false);
        return;
      }

      if (res.ok && data?.status === "success" && data?.link) {
        // 3. Direct browser redirection to Flutterwave secure payment page
        window.location.href = data.link;
      } else {
        setErrorMessage(data?.message || data?.error || "Failed to initialize payment gateway. Please try again.");
        setIsProcessing(false);
      }
    } catch (err: unknown) {
      console.error("[Enrollment Error]:", err);
      setErrorMessage("Could not reach payment servers. Please check your internet connection.");
      setIsProcessing(false);
    }
  };

  const handleShare = async () => {
    if (typeof window === "undefined") return;
    const shareUrl = window.location.href;

    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({
          title: course.title,
          url: shareUrl,
        });
        return;
      } catch (err: unknown) {
        if (err instanceof Error && err.name === "AbortError") return;
        // Fall back to clipboard if Web Share fails
      }
    }

    if (navigator?.clipboard?.writeText) {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <>
      <div className="bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden transition-all duration-300">
        {/* 1. Video Preview Area (Udemy Exact Style - Collapses on desktop scroll) */}
        <div 
          onClick={() => setPreviewOpen(true)}
          className={`relative w-full overflow-hidden bg-slate-950 cursor-pointer group transition-all duration-300 ease-in-out ${
            isScrolled ? "max-h-0 opacity-0 pointer-events-none" : "max-h-[240px] aspect-video opacity-100"
          }`}
        >
          {(course.thumbnailUrl || course.imageUrl) ? (
            <img
              src={course.thumbnailUrl || course.imageUrl}
              alt={course.title}
              loading="lazy"
              className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-500 opacity-80"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-slate-900 via-slate-950 to-black text-slate-400 opacity-80">
              <span className="font-mono text-xs font-bold">{course.code}</span>
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-black/40 to-black/30 group-hover:bg-black/40 transition-colors" />

          {/* Centered Circular Play Button */}
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3">
            <div className="w-16 h-16 rounded-full bg-white/95 text-slate-900 flex items-center justify-center shadow-xl group-hover:scale-110 group-active:scale-95 transition-transform">
              <Play className="w-7 h-7 fill-current ml-1 text-slate-900" />
            </div>
            <span className="text-white font-bold text-sm tracking-wide drop-shadow-md">
              Preview this course
            </span>
          </div>

          {/* Top subtle overlay badge */}
          <div className="absolute top-3 right-3 bg-black/60 backdrop-blur-md px-2.5 py-1 rounded text-[11px] font-mono font-bold text-white">
            {course.contactHours}h On-Demand
          </div>
        </div>

        {/* 2. Pricing & CTAs */}
        <div className="p-6 sm:p-7 space-y-6">
          {/* Price Heading */}
          <div>
            <div className="flex items-baseline gap-3">
              <span className="text-3xl sm:text-4xl font-black text-slate-900 font-mono tracking-tight">
                ₦{course?.price ? Number(course.price).toLocaleString() : '5,000'}
              </span>
              {course?.originalPrice && course.originalPrice > (course?.price || 0) ? (
                <span className="text-base font-semibold text-slate-400 line-through font-mono">
                  ₦{Number(course.originalPrice).toLocaleString()}
                </span>
              ) : course?.originalPriceNgn ? (
                <span className="text-base font-semibold text-slate-400 line-through font-mono">
                  {course.originalPriceNgn}
                </span>
              ) : null}
              {course?.originalPrice && course.originalPrice > (course?.price || 0) ? (
                <span className="text-xs font-bold text-[#D74000] bg-orange-50 px-2 py-0.5 rounded border border-orange-200">
                  {Math.round(((course.originalPrice - (course?.price || 0)) / course.originalPrice) * 100)}% off
                </span>
              ) : course?.discountPercentage ? (
                <span className="text-xs font-bold text-[#D74000] bg-orange-50 px-2 py-0.5 rounded border border-orange-200">
                  {course.discountPercentage}% off
                </span>
              ) : null}
            </div>

            {/* Urgency / Enrollment Callout */}
            {enrolled ? (
              <div className="flex items-center gap-1.5 text-xs text-emerald-700 font-semibold mt-2">
                <CheckCircle className="w-3.5 h-3.5 shrink-0" />
                <span>You are enrolled in this course</span>
              </div>
            ) : (
              <div className="flex items-center gap-1.5 text-xs text-[#E13B2B] font-semibold mt-2">
                <Clock className="w-3.5 h-3.5 animate-pulse" />
                <span>2 days left at this price!</span>
              </div>
            )}
          </div>

          {/* Error Notice */}
          {errorMessage && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
              {errorMessage}
            </div>
          )}

          {/* Action Buttons */}
          {enrolled ? (
            <div className="space-y-2.5">
              <button
                type="button"
                disabled
                aria-disabled="true"
                className="w-full py-3.5 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold text-sm sm:text-base flex items-center justify-center gap-2 cursor-not-allowed"
              >
                <CheckCircle className="w-5 h-5 shrink-0" />
                <span>Enrolled</span>
              </button>

              <Link
                href={`/learn/${course.slug}`}
                className="w-full py-3.5 rounded-xl bg-[#2B82C9] hover:bg-[#226ba8] active:scale-[0.98] text-white font-bold text-sm sm:text-base shadow-lg shadow-[#2B82C9]/25 transition-all flex items-center justify-center gap-2"
              >
                <Play className="w-4 h-4 fill-current shrink-0" />
                <span>Go to Classroom</span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </Link>
            </div>
          ) : (
            <div className="space-y-2.5">
              <button
                onClick={handleEnroll}
                disabled={isProcessing}
                className="w-full py-3.5 rounded-xl bg-[#2B82C9] hover:bg-[#226ba8] active:scale-[0.98] text-white font-bold text-sm sm:text-base shadow-lg shadow-[#2B82C9]/25 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {isProcessing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Connecting to Flutterwave...</span>
                  </>
                ) : (
                  <>
                    <Zap className="w-4 h-4 fill-current" />
                    <span>Enroll in Academy</span>
                  </>
                )}
              </button>

              <button
                onClick={handleEnroll}
                disabled={isProcessing}
                className="w-full py-3.5 rounded-xl border-2 border-slate-900 hover:bg-slate-900 hover:text-white active:scale-[0.98] text-slate-900 font-bold text-sm sm:text-base transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <span>{isProcessing ? "Processing..." : "Buy Now"}</span>
              </button>
            </div>
          )}

          {/* Lifetime Access Note */}
          <div className="text-center text-xs text-slate-500 pt-1">
            <p className="text-[12px] font-medium text-slate-600">
              Full Lifetime Access • Learn at your own pace
            </p>
          </div>

          {/* Share link */}
          <div className="pt-4 border-t border-slate-100 flex items-center justify-center text-xs font-semibold text-slate-600">
            <button 
              type="button"
              onClick={handleShare}
              className="flex items-center gap-1.5 hover:text-[#2B82C9] transition-colors cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>{copied ? "Link Copied!" : "Share"}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Video Preview Modal */}
      <VideoPreviewModal
        isOpen={previewOpen}
        onClose={() => setPreviewOpen(false)}
        title={course.title}
        courseTitle={course.title}
      />
    </>
  );
}
