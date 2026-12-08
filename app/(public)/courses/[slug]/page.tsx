import { notFound } from "next/navigation";
import Link from "next/link";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/db";
import { Role } from "@prisma/client";
import { 
  ChevronRight, 
  Award, 
  Star, 
  Globe, 
  MessageSquare, 
  Calendar, 
  Check, 
  CheckCircle,
  UserCheck, 
  GraduationCap,
  Clock,
  BookOpen,
  FileText,
  Smartphone,
  Eye
} from "lucide-react";
import { getCourseBySlug } from "@/lib/courses";
import SyllabusAccordion from "@/components/course/SyllabusAccordion";
import EnrollmentWidget from "@/components/course/EnrollmentWidget";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const course = await getCourseBySlug(slug);
  if (!course) {
    return {
      title: "Course Not Found | Subway Schools",
    };
  }
  return {
    title: `${course.title} | Subway Schools`,
    description: course.subtitle || course.description?.slice(0, 160) || "Accredited solar engineering training program.",
    openGraph: {
      title: course.title,
      description: course.subtitle || course.description?.slice(0, 160),
      images: (course.thumbnailUrl || course.imageUrl || course.thumbnailImage)
        ? [course.thumbnailUrl || course.imageUrl || course.thumbnailImage]
        : [],
    },
  };
}

export default async function CourseDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  let course: Awaited<ReturnType<typeof getCourseBySlug>> = null;
  try {
    course = await getCourseBySlug(slug);
  } catch (error) {
    console.error("[COURSES_PAGE_ERROR]: Error in getCourseBySlug:", error);
  }

  if (!course) {
    notFound();
  }

  // Check publication status and RBAC preview authorization
  const isPublished = course.isPublished || course.status === "PUBLISHED";
  const session = await getServerSession(authOptions);
  const user = session?.user;
  const isPrivileged =
    user?.role === Role.PROGRAM_ADMIN ||
    user?.role === "PROGRAM_ADMIN" ||
    user?.role === Role.SUPER_ADMIN ||
    user?.role === "SUPER_ADMIN" ||
    user?.role === Role.ADMIN ||
    user?.role === "ADMIN" ||
    Boolean(course.instructorId && course.instructorId === user?.id);

  if (!isPublished && !isPrivileged) {
    notFound();
  }

  let isEnrolled = false;
  if (user?.id && course.id) {
    const existingEnrollment = await prisma.enrollment
      .findFirst({
        where: {
          userId: user.id,
          courseId: course.id,
          status: { in: ["ACTIVE", "COMPLETED"] },
        },
        select: { id: true },
      })
      .catch(() => null);
    isEnrolled = Boolean(existingEnrollment);
  }

  const modules = Array.isArray(course?.modules) ? course.modules : [];
  const totalLessons = modules.reduce((sum, m) => sum + (m?.lessons?.length || 0), 0);
  const totalDurationSecs = modules.reduce(
    (sum, m) => sum + (Array.isArray(m?.lessons) ? m.lessons.reduce((lSum, l) => lSum + (l?.durationSec || 0), 0) : 0),
    0
  );
  const totalHours = Math.round(totalDurationSecs / 3600) || course?.contactHours || 40;

  return (
    <div className="relative min-h-screen bg-white">
      {/* Admin Preview Mode Alert Banner */}
      {!isPublished && (
        <div className="bg-amber-500 text-slate-950 px-4 py-2.5 text-xs font-bold text-center flex items-center justify-center gap-2 shadow-sm sticky top-0 z-50">
          <Eye className="w-4 h-4 shrink-0" />
          <span>
            Staff Preview Mode: This syllabus is currently <strong className="uppercase underline">{course.status || "UNPUBLISHED"}</strong>. It is hidden from learners and visible only to verified curriculum reviewers and faculty.
          </span>
        </div>
      )}

      {/* 1. Full-Bleed 100vw Dark Hero Header Section */}
      <section className="w-full bg-[#080f1e] text-white py-10 lg:py-14 border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start relative">
            {/* Left Column (lg:col-span-8) */}
            <div className="lg:col-span-8 space-y-4">
              {/* Breadcrumbs */}
              <div className="flex items-center flex-wrap gap-2 text-xs font-semibold text-slate-300">
                <Link href="/" className="hover:text-white transition-colors">Home</Link>
                <ChevronRight className="w-3.5 h-3.5 text-slate-500" />
                <Link href="/courses" className="hover:text-white transition-colors">Courses</Link>
                <ChevronRight className="w-3.5 h-3.5 text-slate-500" />
                <span className="text-sky-400 font-mono">{course.code}</span>
              </div>

              {/* Title */}
              <h1 className="text-3xl lg:text-4xl font-bold tracking-tight text-white mt-3 leading-tight">
                {course.title}
              </h1>

              {/* Subtitle */}
              {course.subtitle && (
                <p className="text-slate-300 text-base mt-3 leading-relaxed">
                  {course.subtitle}
                </p>
              )}

              {/* Social proof line */}
              <div className="flex items-center flex-wrap gap-3 pt-1 text-xs sm:text-sm">
                <span className="px-2.5 py-0.5 rounded font-black text-xs uppercase tracking-wide bg-[#ECEB98] text-[#3D3C0A]">
                  {course.badge || "Bestseller"}
                </span>

                <div className="flex items-center gap-1.5 text-amber-400 font-bold">
                  <span>{course.rating || 4.9}</span>
                  <div className="flex items-center">
                    {[...Array(5)].map((_, i) => (
                      <Star key={i} className="w-3.5 h-3.5 fill-current" />
                    ))}
                  </div>
                </div>

                <span className="text-sky-300 underline cursor-pointer">
                  ({(course.ratingCount || 2450).toLocaleString()} ratings)
                </span>

                <span className="text-slate-300">
                  {(course.studentsCount || 14200).toLocaleString()} students enrolled
                </span>
              </div>

              {/* Author line */}
              <p className="text-xs sm:text-sm text-slate-300">
                Created by{" "}
                <span className="text-white font-bold underline cursor-pointer">
                  {course.instructor || "Engr. Asanga (Certified Solar Professional, 20+ Years Experience)"}
                </span>
              </p>

              {/* Metadata badges */}
              <div className="flex items-center flex-wrap gap-4 pt-2 text-xs text-slate-300 font-medium">
                <div className="flex items-center gap-1.5">
                  <Calendar className="w-4 h-4 text-slate-400" />
                  <span>Last updated 8/2026</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Globe className="w-4 h-4 text-slate-400" />
                  <span>English</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <MessageSquare className="w-4 h-4 text-slate-400" />
                  <span>English [Auto]</span>
                </div>
                <div className="flex items-center gap-1.5 text-emerald-400">
                  <Award className="w-4 h-4" />
                  <span>Subway Schools Certificate</span>
                </div>
                {isEnrolled && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                    <CheckCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>Enrolled</span>
                  </span>
                )}
              </div>
            </div>

            {/* Right Column Placeholder on Desktop */}
            <div className="lg:col-span-4 hidden lg:block" />
          </div>
        </div>
      </section>

      {/* 2. White Lower Content Body */}
      <section className="w-full bg-white py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start relative">
            
            {/* Left Column (lg:col-span-8) */}
            <div className="lg:col-span-8 space-y-8 order-2 lg:order-1">
              
              {/* "LEARNING OUTCOMES" card container */}
              {course.whatYouWillLearn && course.whatYouWillLearn.length > 0 && (
                <div className="rounded-xl border border-slate-200 p-6 bg-white shadow-xs space-y-4">
                  <div>
                    <h2 className="text-xl font-bold text-slate-900 tracking-tight uppercase">
                      LEARNING OUTCOMES
                    </h2>
                    <p className="text-sm font-medium text-slate-500 mt-1">
                      After completing the course, the learner should be able to:
                    </p>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4 text-xs sm:text-sm text-slate-700">
                    {(course.whatYouWillLearn || []).map((item: string, idx: number) => (
                      <div key={idx} className="flex items-start gap-2.5">
                        <Check className="w-4 h-4 text-[#2B82C9] shrink-0 mt-0.5 stroke-[2.5]" />
                        <span className="leading-snug">{item}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* "This course includes:" 2-column list immediately above curriculum */}
              <div className="rounded-xl border border-slate-200 p-6 bg-white shadow-xs">
                <h2 className="text-xl font-bold text-slate-900 mb-4">
                  This course includes:
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 text-xs sm:text-sm text-slate-700">
                  <div className="flex items-center gap-3">
                    <Clock className="w-4 h-4 text-[#2B82C9] shrink-0" />
                    <span>{course?.contactHours || 48} hours on-demand video</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <BookOpen className="w-4 h-4 text-[#2B82C9] shrink-0" />
                    <span>{course?.modules?.length || 0} modules ({totalLessons} technical lessons)</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <FileText className="w-4 h-4 text-[#2B82C9] shrink-0" />
                    <span>Two hard copies official textbooks included</span>
                  </div>
                  <div className="flex items-center gap-3 text-[#2B82C9] font-semibold bg-blue-50/70 p-2.5 rounded-xl border border-blue-100">
                    <Award className="w-4 h-4 text-[#2B82C9] shrink-0" />
                    <span>Official Subway Schools Accredited Certificate of Completion</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <Smartphone className="w-4 h-4 text-[#2B82C9] shrink-0" />
                    <span>Access on mobile, tablet, and desktop</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <Award className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>Verifiable digital credential &amp; portfolio badge</span>
                  </div>
                </div>
              </div>

              {/* "Curriculum Depth: Modules • Technical Lessons" accordion list */}
              <div className="rounded-xl border border-slate-200 p-6 sm:p-8 bg-white shadow-xs space-y-5">
                <div>
                  <h2 className="text-xl font-bold text-slate-900 tracking-tight">
                    Course content
                  </h2>
                  <p className="text-xs text-slate-500 mt-1 font-medium">
                    Curriculum Depth: {course?.modules?.length || 0} Modules • {totalLessons} Technical Lessons • {totalHours}h total length
                  </p>
                </div>

                <SyllabusAccordion 
                  modules={modules} 
                  courseSlug={course?.slug} 
                  courseTitle={course?.title}
                />
              </div>

              {/* Certificate of Completion Included Banner */}
              <div className="rounded-xl p-6 border-l-4 border-l-[#2B82C9] border border-slate-200 bg-white shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Award className="w-5 h-5 text-[#2B82C9]" />
                    <h3 className="text-base font-bold text-slate-900">
                      Official Certificate of Completion Included
                    </h3>
                  </div>
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed max-w-2xl">
                    Earn an accredited Subway Schools Certificate of Completion upon finishing all modules and passing final evaluations. Each credential features verifiable digital verification for employers and academic portfolios.
                  </p>
                </div>
                <div className="shrink-0 bg-blue-50/80 border border-blue-200/80 p-3 rounded-xl text-center min-w-[150px]">
                  <span className="text-[10px] font-mono font-bold uppercase text-[#2B82C9] block">ACCREDITED CREDENTIAL</span>
                  <span className="text-lg font-black text-slate-900">100% Included</span>
                </div>
              </div>

              {/* Explore Related Topics / Skills */}
              <div className="space-y-3">
                <h3 className="text-sm font-bold uppercase tracking-wider text-slate-900">
                  Explore related topics
                </h3>
                <div className="flex items-center flex-wrap gap-2">
                  {[
                    "Solar PV System Design",
                    "Electrical Load Auditing",
                    "LiFePO4 Battery Storage",
                    "Pure Sine Wave Inverters",
                    "Charge Controllers (MPPT)",
                    "Commercial Rooftop HSE",
                    "Solar Entrepreneurship"
                  ].map((tag) => (
                    <span
                      key={tag}
                      className="px-3.5 py-1.5 rounded-full text-xs font-semibold bg-white border border-slate-200 text-slate-700 hover:border-[#2B82C9] hover:text-[#2B82C9] transition-colors cursor-pointer shadow-2xs"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </div>

              {/* Requirements Section */}
              <div className="rounded-xl p-6 sm:p-8 border border-slate-200 bg-white shadow-xs space-y-4">
                <h2 className="text-xl font-bold text-slate-900 tracking-tight">
                  Requirements
                </h2>
                <ul className="space-y-2 text-xs sm:text-sm text-slate-700 list-disc list-inside">
                  {((course.requirements && course.requirements.length > 0)
                    ? course.requirements
                    : [
                        "Basic understanding of electrical principles (Voltage, Current, Resistance)",
                        "A laptop or smartphone for technical calculation simulations",
                        "Commitment to complete technical assessments and coursework",
                      ]
                  ).map((req: string, idx: number) => (
                    <li key={idx} className="leading-relaxed">
                      {req}
                    </li>
                  ))}
                </ul>
              </div>

              {/* Description Section */}
              <div className="rounded-xl p-6 sm:p-8 border border-slate-200 bg-white shadow-xs space-y-4">
                <h2 className="text-xl font-bold text-slate-900 tracking-tight">
                  Description
                </h2>
                <div className="prose prose-slate max-w-none text-xs sm:text-sm text-slate-700 leading-relaxed space-y-3">
                  <p>{course.description}</p>
                  <p>
                    The course takes students from the fundamentals of solar energy and photovoltaic technology through the identification and application of major solar-system components, electrical load assessment, power auditing, roof characteristics, and the factors that influence solar-system design and installation.
                  </p>
                  <p>
                    A dedicated <strong>Solar Companion Technical Reference</strong> provides additional high-level engineering knowledge covering solar inverters, batteries, solar panels, and solar charge controllers, including their ratings, characteristics, sizing considerations, configurations, and applications.
                  </p>
                </div>
              </div>

              {/* Who this course is for Section */}
              <div className="rounded-xl p-6 sm:p-8 border border-slate-200 bg-white shadow-xs space-y-4">
                <div>
                  <h2 className="text-xl font-bold text-slate-900 tracking-tight">
                    Who this course is for:
                  </h2>
                  <p className="text-sm font-medium text-slate-500 mt-1 mb-3">
                    This course is for:
                  </p>
                </div>
                <ul className="space-y-2 text-xs sm:text-sm text-slate-700 list-disc list-inside">
                  {((course.targetAudience && course.targetAudience.length > 0)
                    ? course.targetAudience
                    : [
                        "Electrical engineers, technicians, and installers aiming for commercial EPC mastery",
                        "Facility directors and solar business entrepreneurs building high-reliability mini-grids",
                      ]
                  ).map((aud: string, idx: number) => (
                    <li key={idx} className="leading-relaxed">
                      {aud}
                    </li>
                  ))}
                </ul>
              </div>

              {/* Instructor Profile */}
              <div className="rounded-xl p-6 sm:p-8 border border-slate-200 bg-white shadow-xs space-y-5">
                <h2 className="text-xl font-bold text-slate-900 tracking-tight">
                  Instructor
                </h2>

                <div className="space-y-4">
                  <div>
                    <h3 className="text-lg font-bold text-[#2B82C9]">
                      Engr. Asanga
                    </h3>
                    <p className="text-xs text-slate-600 font-medium">
                      Certified Solar Professional • Director of Engineering at Subway Energy Limited
                    </p>
                  </div>

                  <div className="flex items-center gap-6 text-xs text-slate-700">
                    <div className="flex items-center gap-2">
                      <Star className="w-4 h-4 text-amber-500 fill-current" />
                      <span><strong>4.9</strong> Instructor Rating</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <GraduationCap className="w-4 h-4 text-[#2B82C9]" />
                      <span><strong>20+ Years</strong> Experience</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <UserCheck className="w-4 h-4 text-emerald-600" />
                      <span><strong>10,000+</strong> Technicians Trained</span>
                    </div>
                  </div>

                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                    Engr. Asanga is the course creator and lead instructor for Subway Schools. A professional Solar Consultant for more than 15 years with over 20 years of practical electrical and power engineering experience. The course is structured to provide students with a practical and systematic understanding of solar-energy systems, from fundamental concepts and component identification through power auditing, electrical-load assessment, system-sizing principles, roof assessment, and solar entrepreneurship.
                  </p>
                </div>
              </div>

            </div>

            {/* Right Column: Floating & Sticky Checkout Card (Udemy Style) */}
            <div className="lg:col-span-4 relative order-1 lg:order-2 self-stretch">
              <div className="lg:-mt-[340px] xl:-mt-[360px] lg:sticky lg:top-24 z-20 transition-all duration-300">
                <EnrollmentWidget course={course} isEnrolled={isEnrolled} />
              </div>
            </div>

          </div>
        </div>
      </section>
    </div>
  );
}
