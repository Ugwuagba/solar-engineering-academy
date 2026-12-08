import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import prisma from "@/lib/db";
import { Role, CourseStatus } from "@prisma/client";
import ActiveCoursesRoster from "./ActiveCoursesRoster";
import ProvisionStaffForm from "./ProvisionStaffForm";
import StaffDirectoryClient, { StaffDirectoryUser } from "./StaffDirectoryClient";
import AuditTrailClient, {
  SerializedAuditEntry,
  StudentEngagementRow,
} from "./AuditTrailClient";
import Link from "next/link";
import {
  ShieldCheck,
  Users,
  Calendar,
  GraduationCap,
  Shield,
  Briefcase,
  CreditCard,
  Receipt,
  Layers,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  Edit,
  Globe,
  Activity,
  MessageCircle
} from "lucide-react";
import { buildWhatsAppChatUrl } from "@/lib/whatsapp";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata = {
  title: "Super Admin | Governance, Learners & Financials",
  description: "Manage system staff, student enrollments, and payment receipts across the platform.",
};

interface PageProps {
  searchParams?: Promise<{ tab?: string }>;
}

export default async function SuperAdminUsersPage({ searchParams }: PageProps) {
  // 1. Defense-in-depth: Verify SUPER_ADMIN role
  const session = await getServerSession(authOptions);

  if (!session?.user?.id) {
    redirect("/login?callbackUrl=/super-admin/users");
  }

  if (session.user.isSuspended) {
    redirect("/login?error=AccountSuspended");
  }

  const role = session.user.role;
  if (role !== Role.SUPER_ADMIN && role !== "SUPER_ADMIN") {
    redirect("/dashboard");
  }

  // Resolve current active tab (?tab=staff | ?tab=learners | ?tab=financials | ?tab=courses | ?tab=landing-pages | ?tab=audit)
  const resolvedParams = searchParams ? await searchParams : {};
  const activeTab =
    resolvedParams.tab === "learners" ||
    resolvedParams.tab === "financials" ||
    resolvedParams.tab === "courses" ||
    resolvedParams.tab === "landing-pages" ||
    resolvedParams.tab === "audit"
      ? resolvedParams.tab
      : "staff";

  // 2. Single live Prisma query for all users + overview counts so KPIs, tabs, and directory always match 100%
  const [
    allUsers,
    allPaymentsTotal,
    publishedCoursesCount,
    landingPagesCount,
    auditLogsCount,
  ] = await Promise.all([
    prisma.user.findMany({
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        isEmailVerified: true,
        isSuspended: true,
        suspendedReason: true,
        lastLoginAt: true,
        createdAt: true,
        courses: {
          select: {
            id: true,
            title: true,
            code: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
    }).catch(() => []),
    prisma.payment.aggregate({
      _sum: { amount: true },
      where: { status: "COMPLETED" },
    }).catch(() => ({ _sum: { amount: 0 } })),
    prisma.course.count({
      where: {
        OR: [
          { status: CourseStatus.PUBLISHED },
          { isPublished: true },
        ],
      },
    }).catch(() => 0),
    prisma.landingPage.count().catch(() => 0),
    prisma.auditLog.count().catch(() => 0),
  ]);

  const STAFF_ROLES = new Set<string>([
    Role.SUPER_ADMIN,
    Role.PROGRAM_ADMIN,
    Role.ADMIN,
    Role.INSTRUCTOR,
    Role.LP_EDITOR,
  ]);
  const LEARNER_ROLES = new Set<string>([Role.LEARNER, Role.STUDENT]);

  const totalUsersCount = allUsers.length;
  const superAdminsCount = allUsers.filter((u) => u.role === Role.SUPER_ADMIN).length;
  const programAdminsCount = allUsers.filter(
    (u) => u.role === Role.PROGRAM_ADMIN || u.role === Role.ADMIN
  ).length;
  const instructorsCount = allUsers.filter((u) => u.role === Role.INSTRUCTOR).length;
  const learnersCount = allUsers.filter((u) => LEARNER_ROLES.has(String(u.role))).length;

  const staffUsers = allUsers.filter((u) => STAFF_ROLES.has(String(u.role)));
  const staffCount = staffUsers.length;
  const totalRevenue = allPaymentsTotal._sum?.amount || 0;

  // 3. Tab-specific data fetching

  // Landing pages
  const landingPages =
    activeTab === "landing-pages"
      ? await prisma.landingPage.findMany({
          orderBy: [{ isPublished: "desc" }, { updatedAt: "desc" }],
        })
      : [];

  // Learners: Students & Learners with their enrollments and payments
  const learnerUsers =
    activeTab === "learners"
      ? await prisma.user.findMany({
          where: {
            role: { in: [Role.LEARNER, Role.STUDENT] },
          },
          select: {
            id: true,
            name: true,
            email: true,
            whatsappNumber: true,
            role: true,
            createdAt: true,
            enrollments: {
              select: {
                id: true,
                amountPaid: true,
                course: {
                  select: {
                    id: true,
                    title: true,
                    code: true,
                  },
                },
              },
            },
            payments: {
              select: {
                id: true,
                amount: true,
                status: true,
              },
            },
          },
          orderBy: { createdAt: "desc" },
        })
      : [];

  // Financials: All Payment records
  const payments =
    activeTab === "financials"
      ? await prisma.payment.findMany({
          include: {
            user: {
              select: {
                id: true,
                name: true,
                email: true,
              },
            },
            course: {
              select: {
                id: true,
                title: true,
                code: true,
              },
            },
          },
          orderBy: { createdAt: "desc" },
        })
      : [];

  // Active Courses: Published courses with instructors and enrolled student rosters
  const publishedCourses =
    activeTab === "courses"
      ? await prisma.course.findMany({
          where: {
            OR: [
              { status: CourseStatus.PUBLISHED },
              { isPublished: true },
            ],
          },
          select: {
            id: true,
            title: true,
            code: true,
            slug: true,
            level: true,
            price: true,
            status: true,
            instructorName: true,
            instructor: {
              select: {
                name: true,
                email: true,
              },
            },
            enrollments: {
              orderBy: {
                enrolledAt: "desc",
              },
              select: {
                id: true,
                status: true,
                progressPercent: true,
                enrolledAt: true,
                createdAt: true,
                user: {
                  select: {
                    name: true,
                    email: true,
                    whatsappNumber: true,
                  },
                },
              },
            },
          },
          orderBy: [{ order: "asc" }, { updatedAt: "desc" }],
        })
      : [];

  const serializedPublishedCourses = publishedCourses.map((c) => ({
    id: c.id,
    title: c.title,
    code: c.code,
    slug: c.slug,
    level: c.level,
    price: Number(c.price || 0),
    status: c.status,
    instructorName: c.instructor?.name || c.instructorName || "Faculty Lead",
    instructorEmail: c.instructor?.email || "No email available",
    enrollments: c.enrollments.map((e) => ({
      id: e.id,
      name: e.user?.name || "Student Learner",
      email: e.user?.email || "No email available",
      whatsappNumber: e.user?.whatsappNumber ?? null,
      enrolledAt: (e.enrolledAt || e.createdAt).toISOString(),
      status: e.status || "ACTIVE",
      progressPercent: Math.round(e.progressPercent || 0),
    })),
  }));

  const serializedStaffUsers: StaffDirectoryUser[] = staffUsers.map((u) => ({
    id: u.id,
    name: u.name,
    email: u.email,
    role: String(u.role),
    isSuspended: Boolean(u.isSuspended),
    suspendedReason: u.suspendedReason ?? null,
    lastLoginAt: u.lastLoginAt ? u.lastLoginAt.toISOString() : null,
    createdAt: u.createdAt.toISOString(),
    courseCount: u.courses?.length || 0,
  }));

  // Tab 6: Activity & Audit Trail (STRICTLY Super Admin only)
  let serializedAuditEntries: SerializedAuditEntry[] = [];
  let engagementRows: StudentEngagementRow[] = [];

  if (activeTab === "audit") {
    const [auditRows, courseSummaries, progressRows] = await Promise.all([
      prisma.auditLog.findMany({
        take: 300,
        orderBy: { timestamp: "desc" },
        include: {
          actor: {
            select: {
              id: true,
              name: true,
              email: true,
              role: true,
            },
          },
        },
      }).catch(() => []),
      prisma.course.findMany({
        select: {
          id: true,
          code: true,
          title: true,
          modules: {
            select: {
              _count: { select: { lessons: true } },
            },
          },
        },
      }).catch(() => []),
      prisma.lessonProgress.findMany({
        where: {
          OR: [
            { watchTimeSeconds: { gt: 0 } },
            { completed: true },
          ],
        },
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
          lesson: {
            select: {
              module: {
                select: {
                  courseId: true,
                },
              },
            },
          },
        },
      }).catch(() => []),
    ]);

    serializedAuditEntries = auditRows.map((row) => {
      const detailsObj =
        row.details && typeof row.details === "object" && !Array.isArray(row.details)
          ? (row.details as Record<string, unknown>)
          : {};

      const fallbackEmail =
        typeof detailsObj.email === "string"
          ? detailsObj.email
          : typeof detailsObj.actorEmail === "string"
          ? detailsObj.actorEmail
          : typeof detailsObj.performedBy === "string"
          ? detailsObj.performedBy
          : null;

      const fallbackRole =
        typeof detailsObj.role === "string" ? detailsObj.role : null;

      const summaryParts: string[] = [];
      if (detailsObj.previousRole && detailsObj.newRole) {
        summaryParts.push(`${String(detailsObj.previousRole)} -> ${String(detailsObj.newRole)}`);
      }
      const isRevisionRequest = row.action === "COURSE_REVISION_REQUESTED";
      if (
        !isRevisionRequest &&
        row.action !== "COURSE_SUBMITTED" &&
        typeof detailsObj.reason === "string" &&
        detailsObj.reason
      ) {
        summaryParts.push(`Reason: ${detailsObj.reason}`);
      }
      if (typeof detailsObj.reassignedCoursesCount === "number") {
        summaryParts.push(`Reassigned courses: ${detailsObj.reassignedCoursesCount}`);
      }
      const titleValue =
        typeof detailsObj.courseTitle === "string" && detailsObj.courseTitle.trim()
          ? detailsObj.courseTitle.trim()
          : typeof detailsObj.title === "string" && detailsObj.title.trim()
          ? detailsObj.title.trim()
          : null;
      if (titleValue) {
        summaryParts.push(titleValue);
      }
      if (typeof detailsObj.provider === "string") {
        summaryParts.push(`Sign-in (${detailsObj.provider})`);
      }

      let rawSummary =
        summaryParts.length > 0
          ? summaryParts.join(" • ")
          : typeof row.details === "string"
          ? row.details
          : titleValue || row.resource;

      // Strip any feedback/notes clauses defensively
      rawSummary = rawSummary.replace(/\s*[•·|]?\s*Feedback:.*$/i, "").trim();

      return {
        id: row.id,
        timestamp: row.timestamp.toISOString(),
        action: row.action,
        resource: row.resource,
        targetType: row.targetType ?? null,
        targetId: row.targetId ?? null,
        actorName: row.actor?.name ?? (typeof detailsObj.name === "string" ? detailsObj.name : null),
        actorEmail: row.actor?.email ?? fallbackEmail,
        actorRole: row.actor?.role ? String(row.actor.role) : fallbackRole,
        detailsSummary: rawSummary || row.resource,
      };
    });

    const courseMap = new Map<
      string,
      { code: string; title: string; totalLessons: number }
    >();
    courseSummaries.forEach((c) => {
      const totalLessons = c.modules.reduce(
        (sum, m) => sum + (m._count?.lessons || 0),
        0
      );
      courseMap.set(c.id, {
        code: c.code,
        title: c.title,
        totalLessons,
      });
    });

    const engagementMap = new Map<string, StudentEngagementRow>();
    progressRows.forEach((lp) => {
      const resolvedCourseId = lp.lesson?.module?.courseId || lp.courseId;
      const key = `${lp.userId}::${resolvedCourseId}`;
      const courseMeta = courseMap.get(resolvedCourseId);
      const watchedDate = (lp.lastWatchedAt || lp.updatedAt).toISOString();

      const existing = engagementMap.get(key);
      if (!existing) {
        engagementMap.set(key, {
          key,
          studentName: lp.user?.name || "Student Learner",
          studentEmail: lp.user?.email || "Unknown",
          courseTitle: courseMeta?.title || "Solar Engineering Course",
          courseCode: courseMeta?.code || "COURSE",
          totalWatchSeconds: lp.watchTimeSeconds || 0,
          lessonsCompleted: lp.completed ? 1 : 0,
          totalLessons: courseMeta?.totalLessons || 0,
          lastWatchedAt: watchedDate,
        });
      } else {
        existing.totalWatchSeconds += lp.watchTimeSeconds || 0;
        if (lp.completed) existing.lessonsCompleted += 1;
        if (watchedDate > existing.lastWatchedAt) {
          existing.lastWatchedAt = watchedDate;
        }
      }
    });

    engagementRows = Array.from(engagementMap.values()).sort((a, b) =>
      b.lastWatchedAt.localeCompare(a.lastWatchedAt)
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 py-5 sm:py-6">
      <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 space-y-8">
        
        {/* ─── Header Bar ─── */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-6">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                <ShieldCheck className="w-3.5 h-3.5" /> SUPER ADMIN
              </span>
              <span className="text-xs text-slate-500 font-mono">EXECUTIVE CONTROL CENTER</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              Platform Administration
            </h1>
            <p className="text-sm text-slate-600">
              Manage staff permissions, review learner enrollments, and track institution-wide payment receipts.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/admin?from=/super-admin/users"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 shadow-2xs transition"
            >
              Admin Studio
            </Link>
            <Link
              href="/program-admin?from=/super-admin/users"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 shadow-2xs transition"
            >
              Program Admin
            </Link>
            <Link
              href="/instructor?from=/super-admin/users"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 shadow-2xs transition"
            >
              Instructor Studio
            </Link>
            <Link
              href="/lp-admin?from=/super-admin/users"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 shadow-2xs transition"
            >
              LP Studio
            </Link>
          </div>
        </div>

        {/* ─── Metric Badges ─── */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 sm:gap-4">
          <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs">
            <div className="flex items-center justify-between text-slate-500 mb-1">
              <span className="text-xs font-medium">Total Users</span>
              <Users className="w-4 h-4 text-slate-500" />
            </div>
            <p className="text-xl sm:text-2xl font-bold text-slate-900">{totalUsersCount}</p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs">
            <div className="flex items-center justify-between text-slate-500 mb-1">
              <span className="text-xs font-medium">Super Admins</span>
              <Shield className="w-4 h-4 text-amber-600" />
            </div>
            <p className="text-xl sm:text-2xl font-bold text-slate-900">{superAdminsCount}</p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs">
            <div className="flex items-center justify-between text-slate-500 mb-1">
              <span className="text-xs font-medium">Program Admins</span>
              <Briefcase className="w-4 h-4 text-[#2B82C9]" />
            </div>
            <p className="text-xl sm:text-2xl font-bold text-slate-900">{programAdminsCount}</p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs">
            <div className="flex items-center justify-between text-slate-500 mb-1">
              <span className="text-xs font-medium">Instructors</span>
              <GraduationCap className="w-4 h-4 text-emerald-600" />
            </div>
            <p className="text-xl sm:text-2xl font-bold text-slate-900">{instructorsCount}</p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs col-span-2 sm:col-span-1">
            <div className="flex items-center justify-between text-slate-500 mb-1">
              <span className="text-xs font-medium">Learners</span>
              <Users className="w-4 h-4 text-indigo-600" />
            </div>
            <p className="text-xl sm:text-2xl font-bold text-slate-900">{learnersCount}</p>
          </div>
        </div>

        {/* ─── URL-Based Tab Navigation ─── */}
        <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-200 pb-2">
          <Link
            href="/super-admin/users?tab=staff"
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all border ${
              activeTab === "staff"
                ? "bg-amber-50 text-amber-800 border-amber-300 shadow-2xs"
                : "bg-white text-slate-600 hover:text-slate-900 hover:bg-slate-100 border-slate-200"
            }`}
          >
            <Shield className="w-3.5 h-3.5 shrink-0" />
            Staff Governance
            <span className="ml-1 px-1.5 py-0.5 rounded-full text-[11px] font-mono bg-slate-100 text-slate-700 border border-slate-200">
              {staffCount}
            </span>
          </Link>

          <Link
            href="/super-admin/users?tab=learners"
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all border ${
              activeTab === "learners"
                ? "bg-amber-50 text-amber-800 border-amber-300 shadow-2xs"
                : "bg-white text-slate-600 hover:text-slate-900 hover:bg-slate-100 border-slate-200"
            }`}
          >
            <GraduationCap className="w-3.5 h-3.5 shrink-0" />
            Enrolled Learners
            <span className="ml-1 px-1.5 py-0.5 rounded-full text-[11px] font-mono bg-slate-100 text-slate-700 border border-slate-200">
              {learnersCount}
            </span>
          </Link>

          <Link
            href="/super-admin/users?tab=financials"
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all border ${
              activeTab === "financials"
                ? "bg-amber-50 text-amber-800 border-amber-300 shadow-2xs"
                : "bg-white text-slate-600 hover:text-slate-900 hover:bg-slate-100 border-slate-200"
            }`}
          >
            <CreditCard className="w-3.5 h-3.5 shrink-0" />
            Payment Receipts
            <span className="ml-1 px-1.5 py-0.5 rounded-full text-[11px] font-mono bg-slate-100 text-slate-700 border border-slate-200">
              ₦{totalRevenue.toLocaleString()}
            </span>
          </Link>

          <Link
            href="/super-admin/users?tab=courses"
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all border ${
              activeTab === "courses"
                ? "bg-emerald-50 text-emerald-700 border-emerald-300 shadow-2xs"
                : "bg-white text-slate-600 hover:text-slate-900 hover:bg-slate-100 border-slate-200"
            }`}
          >
            <GraduationCap className="w-3.5 h-3.5 shrink-0" />
            Active Courses &amp; Rosters
            <span className="ml-1 px-1.5 py-0.5 rounded-full text-[11px] font-mono bg-slate-100 text-slate-700 border border-slate-200">
              {publishedCoursesCount}
            </span>
          </Link>

          <Link
            href="/super-admin/users?tab=landing-pages"
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all border ${
              activeTab === "landing-pages"
                ? "bg-blue-50 text-blue-700 border-blue-300 shadow-2xs"
                : "bg-white text-slate-600 hover:text-slate-900 hover:bg-slate-100 border-slate-200"
            }`}
          >
            <Layers className="w-3.5 h-3.5 shrink-0" />
            Landing Pages
            <span className="ml-1 px-1.5 py-0.5 rounded-full text-[11px] font-mono bg-slate-100 text-slate-700 border border-slate-200">
              {landingPagesCount}
            </span>
          </Link>

          <Link
            href="/super-admin/users?tab=audit"
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all border ${
              activeTab === "audit"
                ? "bg-amber-50 text-amber-800 border-amber-300 shadow-2xs"
                : "bg-white text-slate-600 hover:text-slate-900 hover:bg-slate-100 border-slate-200"
            }`}
          >
            <Activity className="w-3.5 h-3.5 shrink-0" />
            Activity &amp; Audit Trail
            <span className="ml-1 px-1.5 py-0.5 rounded-full text-[11px] font-mono bg-slate-100 text-slate-700 border border-slate-200">
              {auditLogsCount}
            </span>
          </Link>
        </div>

        {/* ═══════════════════════════════════════════════════════════════════════
            TAB 1: STAFF GOVERNANCE (?tab=staff)
           ═══════════════════════════════════════════════════════════════════════ */}
        {activeTab === "staff" && (
          <div className="space-y-6">
            {/* Staff Provisioning Form */}
            <ProvisionStaffForm />

            {/* Interactive Staff & Administrative Directory */}
            <StaffDirectoryClient
              staffUsers={serializedStaffUsers}
              currentUserId={session.user.id}
            />
          </div>
        )}

        {/* ═══════════════════════════════════════════════════════════════════════
            TAB 2: LEARNERS ONLY (?tab=learners)
           ═══════════════════════════════════════════════════════════════════════ */}
        {activeTab === "learners" && (
          <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Registered Learners Directory</h2>
                <p className="text-xs text-slate-500">
                  Track student cohort enrollments, course activity, and lifetime investment.
                </p>
              </div>
              <span className="text-xs font-mono text-indigo-700 bg-indigo-50 border border-indigo-200 px-3 py-1 rounded-lg">
                {learnerUsers.length} {learnerUsers.length === 1 ? "Learner" : "Learners"}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                  <tr>
                    <th scope="col" className="px-4 py-3">Student Email</th>
                    <th scope="col" className="px-4 py-3">WhatsApp</th>
                    <th scope="col" className="px-4 py-3">Joined Date</th>
                    <th scope="col" className="px-4 py-3">Enrolled Courses</th>
                    <th scope="col" className="px-4 py-3 text-right">Total Spent</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 bg-white font-normal">
                  {learnerUsers.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-12 text-center text-slate-500">
                        No registered learners found on the platform.
                      </td>
                    </tr>
                  ) : (
                    learnerUsers.map((learner) => {
                      const enrolledCount = learner.enrollments?.length || 0;

                      // Compute total spent from Payments (fallback to Enrollment amountPaid)
                      const paymentsSum =
                        learner.payments?.reduce((sum, p) => sum + (p.amount || 0), 0) || 0;
                      const enrollmentsSum =
                        learner.enrollments?.reduce((sum, e) => sum + (e.amountPaid || 0), 0) || 0;
                      const totalSpent = Math.max(paymentsSum, enrollmentsSum);
                      const chatUrl = buildWhatsAppChatUrl(
                        learner.whatsappNumber,
                        `Hello ${learner.name || "there"}, reaching out from Subway Schools...`
                      );

                      return (
                        <tr key={learner.id} className="hover:bg-slate-50 transition-colors">
                          {/* Student Email */}
                          <td className="px-4 py-3 whitespace-nowrap">
                            <div className="flex items-center gap-2.5">
                              <div className="w-8 h-8 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 font-semibold text-xs flex items-center justify-center uppercase shrink-0">
                                {learner.email.charAt(0)}
                              </div>
                              <div className="min-w-0 max-w-[200px]">
                                <div className="font-medium text-slate-900 text-xs sm:text-sm truncate" title={learner.email}>
                                  {learner.email}
                                </div>
                                {learner.name && (
                                  <div className="text-xs text-slate-500 truncate" title={learner.name}>
                                    {learner.name}
                                  </div>
                                )}
                              </div>
                            </div>
                          </td>

                          {/* WhatsApp */}
                          <td className="px-4 py-3 whitespace-nowrap">
                            {learner.whatsappNumber && chatUrl ? (
                              <div className="inline-flex items-center gap-2">
                                <span className="font-mono text-xs text-slate-700">
                                  {learner.whatsappNumber}
                                </span>
                                <a
                                  href={chatUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-semibold transition-colors"
                                  title={`Chat with ${learner.name || learner.email} on WhatsApp`}
                                >
                                  <MessageCircle className="w-3 h-3" />
                                  <span>Chat</span>
                                </a>
                              </div>
                            ) : (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium bg-slate-100 text-slate-500 border border-slate-200">
                                Not provided
                              </span>
                            )}
                          </td>

                          {/* Joined Date */}
                          <td className="px-4 py-3 whitespace-nowrap text-xs text-slate-500">
                            <div className="inline-flex items-center gap-1.5">
                              <Calendar className="w-3.5 h-3.5 text-slate-400" />
                              {new Date(learner.createdAt).toLocaleDateString("en-US", {
                                year: "numeric",
                                month: "short",
                                day: "numeric",
                              })}
                            </div>
                          </td>

                          {/* Enrolled Courses */}
                          <td className="px-4 py-3">
                            {enrolledCount > 0 ? (
                              <div className="flex flex-wrap gap-1.5 max-w-sm">
                                {learner.enrollments.map((enr) => (
                                  <span
                                    key={enr.id}
                                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200 text-xs text-slate-800"
                                    title={enr.course.title}
                                  >
                                    <span className="font-mono text-amber-700 font-semibold">
                                      {enr.course.code}
                                    </span>
                                    <span className="text-slate-600 truncate max-w-[130px]">
                                      {enr.course.title}
                                    </span>
                                  </span>
                                ))}
                              </div>
                            ) : (
                              <span className="text-xs text-slate-500 font-mono">Not yet enrolled</span>
                            )}
                          </td>

                          {/* Total Spent */}
                          <td className="px-4 py-3 whitespace-nowrap text-right font-mono font-semibold text-emerald-700">
                            ₦{totalSpent.toLocaleString()}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ═══════════════════════════════════════════════════════════════════════
            TAB 3: FINANCIALS & PAYMENTS (?tab=financials)
           ═══════════════════════════════════════════════════════════════════════ */}
        {activeTab === "financials" && (
          <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Payment Ledger &amp; Receipts</h2>
                <p className="text-xs text-slate-500">
                  Comprehensive audit trail of course tuition, automated gateway transactions, and settlements.
                </p>
              </div>
              <span className="text-xs font-mono text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-lg">
                {payments.length} {payments.length === 1 ? "Transaction" : "Transactions"}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  <tr>
                    <th scope="col" className="px-4 py-3">Transaction ID</th>
                    <th scope="col" className="px-4 py-3">Student Email</th>
                    <th scope="col" className="px-4 py-3">Course Paid For</th>
                    <th scope="col" className="px-4 py-3">Amount</th>
                    <th scope="col" className="px-4 py-3">Date</th>
                    <th scope="col" className="px-4 py-3 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 bg-white font-normal">
                  {payments.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-6 py-16 text-center">
                        <div className="w-12 h-12 rounded-full bg-slate-100 border border-slate-200 text-slate-400 flex items-center justify-center mx-auto mb-3">
                          <Receipt className="w-6 h-6 text-slate-500" />
                        </div>
                        <p className="text-sm font-semibold text-slate-900">No payment transactions recorded yet</p>
                        <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                          When learners complete course tuition payments, automated gateway receipts will appear here in real-time.
                        </p>
                      </td>
                    </tr>
                  ) : (
                    payments.map((p) => {
                      const isCompleted = p.status === "COMPLETED";

                      return (
                        <tr key={p.id} className="hover:bg-slate-50 transition-colors">
                          {/* Transaction ID */}
                          <td className="px-4 py-3.5 whitespace-nowrap">
                            <span className="font-mono text-xs text-slate-700 bg-slate-100 px-2 py-1 rounded border border-slate-200">
                              {p.id.slice(0, 14)}...
                            </span>
                          </td>

                          {/* Student Email */}
                          <td className="px-4 py-3.5 whitespace-nowrap">
                            <div className="font-medium text-slate-900">{p.user?.email || "Unknown"}</div>
                            {p.user?.name && (
                              <div className="text-xs text-slate-500">{p.user.name}</div>
                            )}
                          </td>

                          {/* Course Paid For */}
                          <td className="px-4 py-3.5">
                            <div className="font-medium text-slate-800">{p.course?.title}</div>
                            <div className="font-mono text-xs text-amber-700">{p.course?.code}</div>
                          </td>

                          {/* Amount in Naira */}
                          <td className="px-4 py-3.5 whitespace-nowrap font-mono font-bold text-slate-900">
                            ₦{Number(p.amount).toLocaleString()}
                          </td>

                          {/* Date */}
                          <td className="px-4 py-3.5 whitespace-nowrap text-xs text-slate-500">
                            <div className="inline-flex items-center gap-1.5">
                              <Calendar className="w-3.5 h-3.5 text-slate-400" />
                              {new Date(p.createdAt).toLocaleDateString("en-US", {
                                year: "numeric",
                                month: "short",
                                day: "numeric",
                              })}
                            </div>
                          </td>

                          {/* Status */}
                          <td className="px-4 py-3.5 whitespace-nowrap text-right">
                            <span
                              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                                isCompleted
                                  ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                  : "bg-amber-50 text-amber-700 border-amber-200"
                              }`}
                            >
                              {isCompleted ? (
                                <CheckCircle2 className="w-3 h-3" />
                              ) : (
                                <AlertCircle className="w-3 h-3" />
                              )}
                              {p.status}
                            </span>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ═══════════════════════════════════════════════════════════════════════
            TAB 4: ACTIVE COURSES & ROSTERS (?tab=courses)
           ═══════════════════════════════════════════════════════════════════════ */}
        {activeTab === "courses" && (
          <ActiveCoursesRoster courses={serializedPublishedCourses} />
        )}

        {/* ═══════════════════════════════════════════════════════════════════════
            TAB 5: LANDING PAGES (?tab=landing-pages)
           ═══════════════════════════════════════════════════════════════════════ */}
        {activeTab === "landing-pages" && (
          <div className="space-y-6">
            {/* Top Info & Studio Link */}
            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                    <Globe className="w-3.5 h-3.5" /> Funnel System
                  </span>
                  <span className="text-xs text-slate-500 font-mono">
                    CMS &amp; CAMPAIGN PAGES
                  </span>
                </div>
                <h2 className="text-lg font-bold text-slate-900">
                  Marketing &amp; Solar Landing Pages
                </h2>
                <p className="text-xs text-slate-600 max-w-2xl">
                  Manage all webinar conversion funnels, custom URL routes, media slots, and WhatsApp group routing. Staff accounts with the <strong>LP_EDITOR</strong> role have focused access to manage these pages.
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <Link
                  href="/lp-admin?from=/super-admin/users"
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-600 text-white shadow-sm transition-all cursor-pointer"
                >
                  <Layers className="w-4 h-4" />
                  <span>Open Landing Page Studio</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>

            {/* Landing Pages Table */}
            <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold text-slate-900">Active Page Directory</h3>
                  <p className="text-xs text-slate-500">
                    Showing all registered landing page slugs and their publish states.
                  </p>
                </div>
                <span className="text-xs font-mono text-slate-700 bg-slate-100 px-3 py-1 rounded-lg border border-slate-200">
                  {landingPages.length} {landingPages.length === 1 ? "Page" : "Pages"}
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-500 uppercase tracking-wider">
                    <tr>
                      <th scope="col" className="px-4 py-3">Page Title</th>
                      <th scope="col" className="px-4 py-3">Live Route</th>
                      <th scope="col" className="px-4 py-3">Status</th>
                      <th scope="col" className="px-4 py-3">Placeholders</th>
                      <th scope="col" className="px-4 py-3">Last Updated</th>
                      <th scope="col" className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 bg-white font-normal">
                    {landingPages.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-6 py-12 text-center text-slate-500">
                          No landing pages found. Open the Landing Page Studio to create one.
                        </td>
                      </tr>
                    ) : (
                      landingPages.map((lp) => (
                        <tr key={lp.id} className="hover:bg-slate-50 transition-colors">
                          {/* Title */}
                          <td className="px-4 py-3.5">
                            <div className="font-medium text-slate-900">{lp.title}</div>
                            {lp.slug === "solar" && (
                              <span className="text-[10px] uppercase font-bold tracking-wider text-amber-800 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200">
                                Master Template
                              </span>
                            )}
                          </td>

                          {/* Live Route */}
                          <td className="px-4 py-3.5 whitespace-nowrap font-mono text-xs text-slate-600">
                            <span className="text-slate-400">/lp/</span>
                            <span className="text-[#2B82C9] font-bold">{lp.slug}</span>
                          </td>

                          {/* Status */}
                          <td className="px-4 py-3.5 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                                lp.isPublished
                                  ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                  : "bg-amber-50 text-amber-700 border-amber-200"
                              }`}
                            >
                              {lp.isPublished ? "Published" : "Draft"}
                            </span>
                          </td>

                          {/* Placeholders */}
                          <td className="px-4 py-3.5 whitespace-nowrap text-xs">
                            <span
                              className={`px-2 py-0.5 rounded-md font-mono text-[11px] border ${
                                lp.showPlaceholders
                                  ? "bg-blue-50 text-blue-700 border-blue-200"
                                  : "bg-slate-100 text-slate-600 border-slate-200"
                              }`}
                            >
                              {lp.showPlaceholders ? "Active" : "Off"}
                            </span>
                          </td>

                          {/* Last Updated */}
                          <td className="px-4 py-3.5 whitespace-nowrap text-xs text-slate-500">
                            <div className="inline-flex items-center gap-1.5">
                              <Calendar className="w-3.5 h-3.5 text-slate-400" />
                              {new Date(lp.updatedAt).toLocaleDateString("en-US", {
                                year: "numeric",
                                month: "short",
                                day: "numeric",
                              })}
                            </div>
                          </td>

                          {/* Actions */}
                          <td className="px-4 py-3.5 whitespace-nowrap text-right">
                            <div className="inline-flex items-center justify-end gap-2">
                              <a
                                href={`/lp/${lp.slug}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium bg-white text-slate-700 border border-slate-200 hover:bg-slate-50 transition-colors"
                              >
                                <ExternalLink className="w-3 h-3" />
                                <span>Live</span>
                              </a>
                              <Link
                                href={`/lp-admin/${lp.id}/edit?from=/super-admin/users`}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium bg-amber-50 text-amber-800 hover:bg-amber-100 border border-amber-200 transition-colors"
                              >
                                <Edit className="w-3 h-3" />
                                <span>Edit</span>
                              </Link>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ═══════════════════════════════════════════════════════════════════════
            TAB 6: ACTIVITY & AUDIT TRAIL (?tab=audit) — SUPER ADMIN ONLY
           ═══════════════════════════════════════════════════════════════════════ */}
        {activeTab === "audit" && (
          <AuditTrailClient
            auditEntries={serializedAuditEntries}
            engagementRows={engagementRows}
          />
        )}

      </div>
    </div>
  );
}
