import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/db";
import HeroSection from "@/components/landing/HeroSection";
import CourseCarouselSection from "@/components/landing/CourseCarouselSection";
import PublicationsSection from "@/components/PublicationsSection";
import SocialProofSection from "@/components/landing/SocialProofSection";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight, BookOpen, PhoneCall } from "lucide-react";
import { CourseStatus, Prisma } from "@prisma/client";

export const dynamic = "force-dynamic";

function parseOutcomes(raw: unknown): string[] {
  if (Array.isArray(raw)) return raw.filter((item): item is string => typeof item === "string" && item.trim().length > 0);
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
}

export default async function HomePage() {
  const session = await getServerSession(authOptions);
  let enrolledCourseIds = new Set<string>();

  if (session?.user?.id) {
    try {
      const enrollments = await prisma.enrollment.findMany({
        where: {
          userId: session.user.id,
          status: { in: ["ACTIVE", "COMPLETED"] },
        },
        select: { courseId: true },
      });
      enrolledCourseIds = new Set(enrollments.map((e) => e.courseId));
    } catch (err) {
      console.error("Error fetching user enrollments in HomePage:", err);
    }
  }

  let dbCourses: Prisma.CourseGetPayload<{
    select: {
      id: true;
      title: true;
      slug: true;
      code: true;
      subtitle: true;
      description: true;
      level: true;
      deliveryType: true;
      contactHours: true;
      price: true;
      originalPrice: true;
      thumbnailUrl: true;
      badge: true;
      instructorName: true;
      whatYoullLearn: true;
      updatedAt: true;
      order: true;
      _count: {
        select: { modules: true };
      };
    };
  }>[] = [];
  try {
    dbCourses = await prisma.course.findMany({
      where: {
        OR: [
          { status: { in: [CourseStatus.PUBLISHED] } },
          { isPublished: true },
        ],
      },
      orderBy: [{ order: "asc" }, { createdAt: "desc" }],
      select: {
        id: true,
        title: true,
        slug: true,
        code: true,
        subtitle: true,
        description: true,
        level: true,
        deliveryType: true,
        contactHours: true,
        price: true,
        originalPrice: true,
        thumbnailUrl: true,
        badge: true,
        instructorName: true,
        whatYoullLearn: true,
        updatedAt: true,
        order: true,
        _count: {
          select: { modules: true },
        },
      },
    });
  } catch (err) {
    console.error("Database connection issue in HomePage:", err);
  }

  // Only render courses fetched directly from database
  const sourceCourses = dbCourses || [];

  const courses = sourceCourses.map((c) => {
    const priceNgn = `₦${Number(c.price || 0).toLocaleString()}`;
    const originalPriceNgn = c.originalPrice ? `₦${Number(c.originalPrice).toLocaleString()}` : undefined;
    const learningOutcomes = parseOutcomes(c.whatYoullLearn);

    return {
      id: c.id,
      code: c.code,
      title: c.title,
      subtitle: c.subtitle,
      slug: c.slug,
      description: c.description || "Practical, industry-standard engineering training paired with verified official accreditation.",
      shortDescription:
        c.subtitle ||
        (c.description ? c.description.slice(0, 150) + "..." : "A comprehensive foundational program covering solar PV design, load auditing, balance of system components, and safe installation practices."),
      level: (c.level as "INTRODUCTORY" | "INTERMEDIATE" | "ADVANCED") || "INTRODUCTORY",
      deliveryType: (c.deliveryType as "SELF_PACED" | "COHORT") || "SELF_PACED",
      mode: c.deliveryType || "SELF_PACED",
      contactHours: c.contactHours || 40,
      hours: c.contactHours || 40,
      price: c.price,
      priceNgn,
      tuitionFee: priceNgn,
      originalPriceNgn,
      thumbnailUrl: c.thumbnailUrl || "",
      thumbnailImage: c.thumbnailUrl || "",
      imageUrl: c.thumbnailUrl || "",
      badge: c.badge || (c.originalPrice ? "Special Offer" : "Accredited"),
      instructor: c.instructorName || "Engr. Asanga (Certified Solar Professional)",
      instructorName: c.instructorName || "Engr. Asanga (Certified Solar Professional)",
      fieldAttachment: "Official Accredited Certificate",
      isPublished: true,
      learningOutcomes,
      whatYouWillLearn: learningOutcomes,
      modulesCount: c._count?.modules ?? 0,
      isEnrolled: enrolledCourseIds.has(c.id),
      updatedAt: c.updatedAt ? new Date(c.updatedAt).toISOString() : undefined,
    };
  });

  // Ensure Solar Installation 101 is first (left) and Solar Installation 102 is second (right)
  courses.sort((a, b) => {
    if (a.code === "SI101" || a.slug?.includes("101")) return -1;
    if (b.code === "SI101" || b.slug?.includes("101")) return 1;
    if (a.code === "SI102" || a.slug?.includes("102")) return 1;
    if (b.code === "SI102" || b.slug?.includes("102")) return -1;
    return 0;
  });

  const primaryCourse =
    courses.find((c) => c.code === "SI101" || c.slug?.includes("101")) ||
    courses[0] ||
    null;

  return (
    <div className="relative bg-white">
      {/* 1. Full-Bleed Cinematic Hero Section with Framer Motion */}
      <HeroSection courses={courses} primaryCourse={primaryCourse} />

      {/* 2. Dynamic Course Showcase & Infinite Scrolling Marquee */}
      <CourseCarouselSection courses={courses} />

      {/* 3. Publications & Engineering Handbooks Reference Section */}
      <PublicationsSection />

      {/* 4. Social Proof & Verified Testimonials */}
      <SocialProofSection />

      {/* 6. Photo-Driven Industrial CTA Banner */}
      <section id="about" className="relative py-24 lg:py-32 bg-slate-950 text-white overflow-hidden">
        {/* Full-bleed background photo */}
        <Image
          src="/images/hero/hero-commercial.jpg"
          alt="Commercial Rooftop Solar Installation"
          fill
          sizes="100vw"
          loading="lazy"
          className="absolute inset-0 w-full h-full object-cover object-center opacity-30"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-slate-950/95 via-slate-950/85 to-slate-900/60" />

        <div className="relative z-10 max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-6">
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight text-white max-w-3xl mx-auto leading-tight">
            Ready to Light Up Your World or Advance Your Solar Career?
          </h2>

          <p className="text-base text-slate-300 max-w-2xl mx-auto leading-relaxed font-normal">
            Whether you need a turn-key commercial rooftop solar system or wish to enroll in our accredited solar engineering programs with Engr. Asanga, our engineering team is standing by.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4">
            <Link
              href="/courses"
              className="w-full sm:w-auto px-8 py-4 rounded-xl bg-[#2B82C9] hover:bg-[#226ba8] active:scale-[0.98] text-white font-bold text-sm sm:text-base shadow-lg shadow-[#2B82C9]/30 flex items-center justify-center gap-2.5 transition-all cursor-pointer"
            >
              <BookOpen className="w-4 h-4" />
              <span>Browse All Academy Tracks</span>
              <ArrowRight className="w-4 h-4" />
            </Link>

            <a
              href="tel:+2347012715632"
              className="w-full sm:w-auto px-8 py-4 rounded-xl bg-white/10 hover:bg-white/20 active:scale-[0.98] backdrop-blur-md border border-white/30 text-white font-bold text-sm sm:text-base flex items-center justify-center gap-2.5 transition-all cursor-pointer"
            >
              <PhoneCall className="w-4 h-4 text-[#E13B2B]" />
              <span>Speak with an Engineer</span>
            </a>
          </div>
        </div>
      </section>
    </div>
  );
}
