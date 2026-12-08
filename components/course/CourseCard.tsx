"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import Link from "next/link";
import { Clock, ArrowRight, Award, CheckCircle, User, Check, Sparkles, Loader2, BookOpen } from "lucide-react";

export interface CourseCardItem {
  id?: string;
  code?: string;
  title?: string;
  subtitle?: string | null;
  shortDescription?: string | null;
  slug?: string;
  description?: string | null;
  instructor?: string | null;
  instructorName?: string | null;
  level?: string;
  deliveryType?: string;
  contactHours?: number | null;
  price?: number | null;
  originalPrice?: number | null;
  priceNgn?: string;
  originalPriceNgn?: string;
  thumbnailImage?: string | null;
  thumbnailUrl?: string | null;
  imageUrl?: string | null;
  badge?: string | null;
  learningOutcomes?: unknown;
  whatYouWillLearn?: unknown;
  whatYoullLearn?: unknown;
  features?: unknown;
  outcomes?: unknown;
  modulesCount?: number;
  modules?: unknown[];
  updatedAt?: string | Date | null;
  isEnrolled?: boolean;
  trainingHours?: string | number;
}

interface CourseCardProps {
  course: CourseCardItem;
  isEnrolled?: boolean;
}

export default function CourseCard({
  course,
  isEnrolled = false,
}: CourseCardProps) {
  const router = useRouter();
  const { data: session, status: authStatus } = useSession();
  const [isProcessing, setIsProcessing] = useState(false);
  const [alreadyEnrolledOverride, setAlreadyEnrolledOverride] = useState(false);

  const enrolled = Boolean(
    isEnrolled || course?.isEnrolled || alreadyEnrolledOverride
  );
  const courseSlug = course?.slug || course?.code?.toLowerCase() || "";

  const handleEnroll = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    if (authStatus === "loading") return;

    if (!session?.user) {
      router.push(`/login?redirect=/courses/${course.slug}`);
      return;
    }

    try {
      setIsProcessing(true);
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
        window.location.href = data.link;
      } else {
        alert(data?.message || data?.error || "Failed to initialize payment gateway. Please try again.");
        setIsProcessing(false);
      }
    } catch (err: unknown) {
      console.error("[Card Enrollment Error]:", err);
      alert("Could not connect to payment gateway. Please check your internet connection.");
      setIsProcessing(false);
    }
  };

  const levelBadge = {
    INTRODUCTORY: "bg-emerald-50 text-emerald-700 border-emerald-200",
    INTERMEDIATE: "bg-blue-50 text-[#2B82C9] border-blue-200",
    ADVANCED: "bg-purple-50 text-purple-700 border-purple-200",
  }[(course?.level || "INTRODUCTORY") as "INTRODUCTORY" | "INTERMEDIATE" | "ADVANCED"] || "bg-blue-50 text-[#2B82C9] border-blue-200";

  const trainingHours =
    course?.code === "SI101" || course?.slug?.includes("101")
      ? 8
      : course?.code === "SI102" || course?.slug?.includes("102")
      ? 15
      : (course?.contactHours || 40);

  const parseRawOutcomes = (raw: unknown): string[] => {
    if (Array.isArray(raw)) {
      return raw.filter((item): item is string => typeof item === "string" && item.trim().length > 0);
    }
    if (typeof raw === "string" && raw.trim().length > 0) {
      try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          return parsed.filter((item): item is string => typeof item === "string" && item.trim().length > 0);
        }
      } catch {
        return [];
      }
    }
    return [];
  };

  const rawOutcomes =
    parseRawOutcomes(course?.learningOutcomes).length > 0
      ? parseRawOutcomes(course?.learningOutcomes)
      : parseRawOutcomes(course?.whatYouWillLearn).length > 0
      ? parseRawOutcomes(course?.whatYouWillLearn)
      : parseRawOutcomes(course?.features).length > 0
      ? parseRawOutcomes(course?.features)
      : parseRawOutcomes(course?.outcomes).length > 0
      ? parseRawOutcomes(course?.outcomes)
      : parseRawOutcomes(course?.whatYoullLearn);

  const fallbackSummary = (course?.subtitle || course?.shortDescription || course?.description || "").trim();
  const outcomes: string[] = (
    rawOutcomes.length > 0
      ? rawOutcomes
      : fallbackSummary
      ? [fallbackSummary]
      : [course?.title || "Accredited solar engineering curriculum"]
  ).map((item) => item.replace(/\t+/g, " ").trim());

  const moduleCount: number =
    typeof course?.modulesCount === "number"
      ? course.modulesCount
      : Array.isArray(course?.modules)
      ? course.modules.length
      : 0;

  const parsedUpdatedDate = course?.updatedAt ? new Date(course.updatedAt) : null;
  const updatedLabel =
    parsedUpdatedDate && !Number.isNaN(parsedUpdatedDate.getTime())
      ? `Updated ${new Intl.DateTimeFormat("en-US", {
          month: "long",
          year: "numeric",
        }).format(parsedUpdatedDate)}`
      : "Accredited Program";

  const priceFormatted = `₦${course?.price ? Number(course.price).toLocaleString() : '5,000'}`;

  const rawImage = course?.imageUrl || course?.thumbnailUrl || course?.thumbnailImage || '/placeholder-course.jpg';
  const [imageError, setImageError] = useState(false);
  const imageSrc = !imageError && rawImage && typeof rawImage === "string" && rawImage.trim().length > 0 ? rawImage : '/placeholder-course.jpg';

  return (
    <div className="deye-card relative group bg-white border border-slate-200 rounded-2xl shadow-xs hover:shadow-2xl hover:border-blue-500 transition-all duration-300 flex flex-col justify-between overflow-hidden h-full">
      {/* Top Blue Accent Line */}
      <div className="absolute top-0 left-0 right-0 h-1 bg-[#2B82C9] opacity-70 group-hover:opacity-100 transition-opacity z-10" />

      {/* --- 1. DEFAULT COMPACT CARD SURFACE --- */}
      <div className="flex flex-col h-full justify-between">
        {/* Course Thumbnail Image Banner */}
        <Link href={`/courses/${course?.slug || course?.code?.toLowerCase() || ''}`} prefetch={false} className="block relative aspect-video w-full overflow-hidden rounded-t-xl bg-slate-900 shrink-0">
          {imageSrc ? (
            <img
              src={imageSrc}
              alt={course?.title || "Course Thumbnail"}
              loading="lazy"
              onError={() => setImageError(true)}
              className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-500"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-slate-800 via-slate-900 to-slate-950 text-slate-300">
              <Award className="w-8 h-8 text-[#2B82C9] mb-1.5 opacity-80" />
              <span className="text-xs font-mono font-bold tracking-wider">{course?.code || "SUBWAY"}</span>
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/70 via-transparent to-black/30 pointer-events-none" />
          
          {/* Top Badges over image */}
          <div className="absolute top-3 left-3 right-3 flex items-center justify-between pointer-events-none">
            <span className="font-mono text-[11px] font-black px-2.5 py-1 rounded-md bg-slate-900/90 backdrop-blur-xs text-white tracking-wide border border-white/10 shadow-sm">
              {course?.code || "SUBWAY"}
            </span>
            <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border uppercase tracking-wider shadow-sm bg-white/95 backdrop-blur-xs ${levelBadge}`}>
              {course?.level || "INTRODUCTORY"}
            </span>
          </div>

          {/* Institution Badge on image bottom-left */}
          <div className="absolute bottom-3 left-3 flex items-center gap-1.5 bg-slate-950/80 backdrop-blur-md px-2.5 py-1 rounded-lg border border-white/15 text-white text-[11px] font-medium shadow-sm">
            <Award className="w-3.5 h-3.5 text-amber-400" />
            <span>Subway Schools</span>
          </div>
        </Link>

        {/* Compact Card Content Body */}
        <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
          <div className="space-y-2.5">
            {/* Module Count & Delivery Badges */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-slate-600 text-xs font-bold font-mono">
                <BookOpen className="w-3.5 h-3.5 text-[#2B82C9] shrink-0" />
                <span>
                  {moduleCount > 0
                    ? `${moduleCount} ${moduleCount === 1 ? "Module" : "Modules"}`
                    : "Accredited Track"}
                </span>
              </div>

              <div className="flex items-center gap-1.5 flex-wrap">
                <div className="flex items-center gap-1 text-[11px] font-medium text-slate-600 bg-slate-100 px-2 py-0.5 rounded-md border border-slate-200">
                  <CheckCircle className="w-3 h-3 text-emerald-600" />
                  <span>Self-Paced</span>
                </div>

                {enrolled ? (
                  <div className="flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                    <CheckCircle className="w-3 h-3 shrink-0" />
                    <span>Enrolled</span>
                  </div>
                ) : (
                  <div className="flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    <span>Enrolling Now</span>
                  </div>
                )}
              </div>
            </div>

            {/* Title */}
            <h3 className="text-lg font-bold text-slate-900 group-hover:text-[#2B82C9] transition-colors leading-snug line-clamp-2">
              <Link href={`/courses/${course?.slug || course?.code?.toLowerCase() || ''}`} prefetch={false}>
                {course?.title || "Solar Engineering Program"}
              </Link>
            </h3>

            {/* Instructor Name */}
            {(course?.instructor || course?.instructorName) && (
              <p className="text-xs font-medium text-slate-500 flex items-center gap-1.5 line-clamp-1">
                <User className="w-3.5 h-3.5 text-[#2B82C9] shrink-0" />
                <span>Instructor: {course?.instructor || course?.instructorName}</span>
              </p>
            )}

            {/* Total Training Hours */}
            <div className="flex items-center gap-1.5 text-xs text-slate-700 font-semibold pt-1">
              <Clock className="w-4 h-4 text-amber-500 shrink-0" />
              <span>{trainingHours} Training Hours</span>
            </div>
          </div>

          {/* Pricing & Syllabus / Classroom CTA */}
          {enrolled ? (
            <div className="pt-3 border-t border-slate-100 space-y-2.5">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-[10px] uppercase font-mono font-semibold text-slate-400 tracking-wider block">
                    Tuition
                  </span>
                  <span className="text-lg font-black text-slate-900 font-mono">
                    {priceFormatted}
                  </span>
                </div>
                <Link
                  href={`/courses/${courseSlug}`}
                  prefetch={false}
                  className="text-xs font-semibold text-slate-500 hover:text-[#2B82C9] transition-colors"
                >
                  View Syllabus
                </Link>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled
                  aria-disabled="true"
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-bold rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 cursor-not-allowed shrink-0"
                >
                  <CheckCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>Enrolled</span>
                </button>
                <Link
                  href={`/learn/${courseSlug}`}
                  prefetch={false}
                  className="flex-1 px-3 py-2 text-xs font-bold text-white bg-[#2B82C9] hover:bg-[#226ba8] active:scale-98 rounded-lg flex items-center justify-center gap-1.5 shadow-xs transition-all"
                >
                  <span>Go to Classroom</span>
                  <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                </Link>
              </div>
            </div>
          ) : (
            <div className="pt-3 flex items-center justify-between border-t border-slate-100">
              <div>
                <span className="text-[10px] uppercase font-mono font-semibold text-slate-400 tracking-wider block">
                  Tuition
                </span>
                <span className="text-xl font-black text-slate-900 font-mono">
                  {priceFormatted}
                </span>
              </div>

              <Link
                href={`/courses/${courseSlug}`}
                prefetch={false}
                className="px-4 py-2 text-xs font-bold text-[#2B82C9] bg-blue-50 hover:bg-blue-100 active:scale-98 rounded-lg flex items-center gap-1.5 transition-all"
              >
                <span>View Syllabus</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          )}
        </div>
      </div>

      {/* --- 2. PURE WHITE HOVER POPOVER OVERLAY --- */}
      <div className="hidden lg:flex absolute inset-0 z-30 bg-white border-2 border-blue-500 rounded-2xl overflow-hidden shadow-2xl flex-col justify-between h-full p-5 opacity-0 pointer-events-none group-hover:opacity-100 group-hover:pointer-events-auto transition-opacity duration-200">
        <div className="space-y-2.5">
          {/* Header Tag */}
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-blue-600 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
              {course?.code || "SUBWAY"} • MASTERCLASS
            </span>
            <span className="text-[10px] font-medium text-slate-400 font-mono">
              {updatedLabel}
            </span>
          </div>

          {/* Course Title */}
          <h4 className="text-base text-slate-900 font-bold leading-snug line-clamp-2">
            {course?.title || "Solar Engineering Program"}
          </h4>

          {/* Duration & Level Meta */}
          <div className="flex items-center gap-3 text-xs text-slate-600 font-medium">
            <span className="text-emerald-700 font-bold">{course?.level || "INTRODUCTORY"}</span>
            <span>•</span>
            <span className="flex items-center gap-1">
              <Clock className="w-3.5 h-3.5 text-amber-500" />
              {trainingHours} Training Hours
            </span>
          </div>

          {/* What You'll Learn Checklist */}
          <div className="pt-2 border-t border-slate-100">
            <p className="text-slate-900 font-bold text-xs tracking-wider uppercase mb-2 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-blue-500" />
              <span>WHAT YOU&apos;LL LEARN</span>
            </p>
            <ul className="space-y-1.5">
              {outcomes.slice(0, 3).map((item: string, idx: number) => (
                <li key={idx} className="flex items-start gap-2">
                  <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                  <span className="text-slate-700 text-xs line-clamp-2 leading-relaxed">{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Hover Popover Bottom Actions */}
        <div className="mt-auto pt-3 border-t border-slate-100">
          <div className="flex items-baseline justify-between mb-2">
            <span className="text-slate-500 text-xs">Tuition Fee</span>
            <span className="text-slate-900 font-extrabold text-xl font-mono">{priceFormatted}</span>
          </div>

          {enrolled ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled
                aria-disabled="true"
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold text-xs cursor-not-allowed shrink-0"
              >
                <CheckCircle className="w-3.5 h-3.5 shrink-0" />
                <span>Enrolled</span>
              </button>
              <Link
                href={`/learn/${courseSlug}`}
                prefetch={false}
                className="flex-1 py-2.5 px-3.5 bg-[#2B82C9] hover:bg-[#226ba8] active:scale-[0.98] text-white font-bold rounded-xl text-center shadow-sm flex items-center justify-center gap-1.5 transition-all cursor-pointer text-xs"
              >
                <span>Go to Classroom</span>
                <ArrowRight className="w-3.5 h-3.5 shrink-0" />
              </Link>
            </div>
          ) : (
            <button
              onClick={handleEnroll}
              disabled={isProcessing}
              className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 active:scale-[0.98] text-white font-medium rounded-xl text-center shadow-sm flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-50 text-xs"
            >
              {isProcessing ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Connecting to Gateway...</span>
                </>
              ) : (
                <>
                  <span>Enroll in Academy</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </>
              )}
            </button>
          )}

          <Link
            href={`/courses/${course?.slug || course?.code?.toLowerCase() || ''}#curriculum`}
            prefetch={false}
            className="bg-slate-100 hover:bg-slate-200 text-slate-800 font-medium rounded-xl py-2.5 text-center block mt-2 transition-colors cursor-pointer text-xs"
          >
            View Course Syllabus
          </Link>
        </div>
      </div>
    </div>
  );
}
