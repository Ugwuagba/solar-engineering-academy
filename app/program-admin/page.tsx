import Link from "next/link";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import prisma from "@/lib/db";
import { Role, CourseStatus, Prisma } from "@prisma/client";
import { 
  Users, 
  BookOpen, 
  Calendar, 
  Award, 
  CheckCircle2, 
  Plus, 
  ArrowLeft,
  Clock,
  Layers,
  Megaphone
} from "lucide-react";
import AdminStudioClient from "@/components/admin/AdminStudioClient";
import NotificationBell from "@/components/announcements/NotificationBell";
import { resolveSafeReturnUrl, withFromParam } from "@/lib/navigation";

export const dynamic = "force-dynamic";
export const revalidate = 0;

interface ProgramAdminStudioPageProps {
  searchParams?: Promise<{ from?: string | string[] }>;
}

export default async function ProgramAdminStudioPage({
  searchParams,
}: ProgramAdminStudioPageProps) {
  const session = await getServerSession(authOptions);

  if (!session || !session.user) {
    redirect("/login?callbackUrl=/program-admin");
  }

  const role = session.user.role;
  const resolvedSearchParams = searchParams ? await searchParams : {};
  const rawFrom =
    typeof resolvedSearchParams.from === "string"
      ? resolvedSearchParams.from
      : null;
  const backLink = resolveSafeReturnUrl(
    role as string | undefined,
    rawFrom,
    "program-admin"
  );
  const isAuthorized =
    role === Role.PROGRAM_ADMIN ||
    role === "PROGRAM_ADMIN" ||
    role === Role.SUPER_ADMIN ||
    role === "SUPER_ADMIN" ||
    role === Role.ADMIN ||
    role === "ADMIN" ||
    role === Role.INSTRUCTOR ||
    role === "INSTRUCTOR" ||
    (role as string) === "DIRECTOR";

  if (!isAuthorized) {
    redirect("/dashboard");
  }

  // 1. Dynamic Server Component Prisma Queries for Metric Cards
  const totalCandidates = await prisma.user.count({
    where: { role: { in: [Role.STUDENT, Role.LEARNER] } },
  }).catch(() => 0);

  const [
    totalEnrollments,
    activeTracks,
    scheduledCohorts,
    totalQuizAttempts,
    passedQuizAttempts,
    completedEnrollmentsCount,
    pendingApprovalCount,
    landingPagesCount,
  ] = await Promise.all([
    prisma.enrollment.count().catch(() => 0),
    prisma.course.count().catch(() => 0),
    prisma.cohort.count().catch(() => 0),
    prisma.quizAttempt.count().catch(() => 0),
    prisma.quizAttempt.count({ where: { passed: true } }).catch(() => 0),
    prisma.enrollment.count({ where: { status: "COMPLETED" } }).catch(() => 0),
    prisma.course.count({ where: { status: CourseStatus.PENDING_APPROVAL } }).catch(() => 0),
    prisma.landingPage.count().catch(() => 0),
  ]);

  // Dynamic milestone pass rate calculation from real database records
  const milestonePassRate = totalQuizAttempts > 0
    ? `${((passedQuizAttempts / totalQuizAttempts) * 100).toFixed(1)}%`
    : completedEnrollmentsCount > 0 && totalEnrollments > 0
    ? `${((completedEnrollmentsCount / totalEnrollments) * 100).toFixed(1)}%`
    : "0.0%";

  // 2. Fetch live curriculum inventory for the studio table
  let dbCourses: Prisma.CourseGetPayload<{
    include: {
      modules: {
        include: {
          lessons: true;
          quiz: true;
        };
      };
    };
  }>[] = [];
  try {
    dbCourses = await prisma.course.findMany({
      orderBy: [{ order: "asc" }, { createdAt: "desc" }],
      include: {
        modules: {
          orderBy: { sortOrder: "asc" },
          include: {
            lessons: {
              orderBy: { sortOrder: "asc" },
            },
            quiz: true,
          },
        },
      },
    });
  } catch (err) {
    console.error("Error fetching courses for Admin Studio Server Component:", err);
  }

  const coursesSource = dbCourses || [];

  const initialCourses = coursesSource.map((c, idx) => ({
    id: c.id || c.code,
    code: c.code,
    title: c.title,
    slug: c.slug,
    level: c.level,
    description: c.description,
    instructorId: c.instructorId,
    instructorName: c.instructorName || "Lead Solar Engineer (Director)",
    price: c.price,
    originalPrice: c.originalPrice,
    contactHours: c.contactHours || 40,
    isPublished: c.isPublished ?? true,
    status: c.status || (c.isPublished ? "PUBLISHED" : "DRAFT"),
    order: c.order ?? idx,
    moduleCount: c.modules?.length ?? 0,
    lessonCount: (c.modules || []).reduce((sum, m) => sum + (m.lessons?.length || 0), 0),
    quizCount: (c.modules || []).filter((m) => !!m.quiz).length,
    createdAt: c.createdAt ? c.createdAt.toString() : new Date().toISOString(),
  }));

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 py-10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-200">
          <div>
            {backLink && (
              <div className="flex items-center gap-2 mb-1.5">
                <Link
                  href={backLink.href}
                  className="text-xs font-semibold text-slate-500 hover:text-[#2B82C9] flex items-center gap-1 transition-colors"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>{backLink.label}</span>
                </Link>
              </div>
            )}
            <div className="flex items-center gap-2.5">
              <span className="px-2.5 py-1 rounded-md bg-blue-50 text-[#2B82C9] border border-blue-200 font-mono text-xs font-bold">
                DIRECTORATE
              </span>
              <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
                Subway Energy Faculty & Curriculum Studio
              </h1>
            </div>
            <p className="text-xs text-slate-500 mt-1.5">
              Lead Administrator: <strong className="text-slate-900">{session?.user?.name || session?.user?.email || "Lead Solar Engineer (Director)"}</strong> • Authority Level: <span className="font-mono text-[#2B82C9] font-bold">ADMIN / DIRECTOR</span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <NotificationBell currentPortal="/program-admin" />
            <Link
              href={withFromParam("/announcements", "/program-admin")}
              prefetch={false}
              className="px-3.5 py-2.5 text-xs font-bold rounded-xl border border-slate-300 hover:bg-slate-100 text-slate-700 hover:text-slate-900 flex items-center gap-2 shadow-2xs transition-all cursor-pointer bg-white"
            >
              <Megaphone className="w-4 h-4 text-[#2B82C9]" />
              <span>Announcements</span>
            </Link>
            <Link
              href={withFromParam("/lp-admin", "/program-admin")}
              prefetch={false}
              className="px-4 py-2.5 text-xs font-bold rounded-xl border border-slate-300 hover:bg-slate-100 text-slate-700 hover:text-slate-900 flex items-center gap-2 shadow-2xs transition-all cursor-pointer bg-white"
            >
              <Layers className="w-4 h-4 text-amber-600" />
              <span>Landing Pages</span>
              {landingPagesCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-amber-500/10 text-amber-600 border border-amber-500/20">
                  {landingPagesCount}
                </span>
              )}
            </Link>
            <Link
              href={withFromParam("/program-admin/review-queue", "/program-admin")}
              prefetch={false}
              className="px-4 py-2.5 text-xs font-bold rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 flex items-center gap-2 shadow-md shadow-amber-500/20 transition-all cursor-pointer"
            >
              <Clock className="w-4 h-4" />
              <span>Review Queue</span>
              {pendingApprovalCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-full text-[10px] font-mono font-black bg-slate-950 text-amber-400">
                  {pendingApprovalCount}
                </span>
              )}
            </Link>
            <Link
              href="/program-admin/students"
              prefetch={false}
              className="px-4 py-2.5 text-xs font-bold rounded-xl border border-slate-300 hover:bg-slate-100 text-slate-700 hover:text-slate-900 flex items-center gap-2 shadow-2xs transition-all cursor-pointer bg-white"
            >
              <Users className="w-4 h-4 text-[#2B82C9]" />
              <span>Students &amp; Payments</span>
            </Link>
            <Link
              href="/program-admin/courses/new"
              prefetch={false}
              className="px-5 py-2.5 text-xs font-bold rounded-xl bg-[#2B82C9] hover:bg-blue-600 text-white flex items-center gap-2 shadow-md shadow-blue-500/20 transition-all cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Create New Program</span>
            </Link>
          </div>
        </div>

        {/* Top Analytics Cards - Dynamically Calculated from Live Database on Every Request */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {/* Card 1: Active Tracks */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-2xs">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold text-slate-500 uppercase font-mono">Active Tracks</span>
              <BookOpen className="w-5 h-5 text-[#2B82C9]" />
            </div>
            <p className="text-3xl font-black text-slate-900 font-mono">{activeTracks || initialCourses.length}</p>
            <p className="text-xs text-emerald-600 mt-1 flex items-center gap-1 font-medium">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>100% Gated &amp; Field-Attached</span>
            </p>
          </div>

          {/* Card 2: Scheduled Cohorts */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-2xs">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold text-slate-500 uppercase font-mono">Scheduled Cohorts</span>
              <Calendar className="w-5 h-5 text-blue-600" />
            </div>
            <p className="text-3xl font-black text-slate-900 font-mono">{scheduledCohorts}</p>
            <p className="text-xs text-slate-500 mt-1">Active Academic Calendar</p>
          </div>

          {/* Card 3: Total Candidates */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-2xs">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold text-slate-500 uppercase font-mono">Total Candidates</span>
              <Users className="w-5 h-5 text-emerald-600" />
            </div>
            <p className="text-3xl font-black text-slate-900 font-mono">{totalCandidates.toLocaleString()}</p>
            <p className="text-xs text-emerald-600 mt-1 flex items-center gap-1 font-medium">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>{totalEnrollments} active course enrollments</span>
            </p>
          </div>

          {/* Card 4: Milestone Pass Rate */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-2xs">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold text-slate-500 uppercase font-mono">
                Milestone Pass Rate
              </span>
              <Award className="w-5 h-5 text-amber-500" />
            </div>
            <p className="text-3xl font-black text-slate-900 font-mono">
              {milestonePassRate}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              {totalQuizAttempts > 0
                ? `${passedQuizAttempts} of ${totalQuizAttempts} assessments passed`
                : completedEnrollmentsCount > 0
                ? `${completedEnrollmentsCount} of ${totalEnrollments} tracks completed`
                : "Live dynamic milestone pass rate"}
            </p>
          </div>
        </div>

        {/* Interactive Curriculum Studio Client */}
        <AdminStudioClient initialCourses={initialCourses} basePath="/program-admin" />
      </div>
    </div>
  );
}
