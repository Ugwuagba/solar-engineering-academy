import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/db";

export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (session.user.isSuspended) {
      return NextResponse.json({ error: "Account suspended" }, { status: 403 });
    }

    const body = await req.json().catch(() => ({}));
    const courseIdInput = typeof body.courseId === "string" ? body.courseId.trim() : "";
    const lessonIdInput = typeof body.lessonId === "string" ? body.lessonId.trim() : "";
    const rawDelta = Number(body.secondsDelta);

    if (!courseIdInput || !lessonIdInput) {
      return NextResponse.json(
        { error: "courseId and lessonId are required" },
        { status: 400 }
      );
    }

    if (!Number.isFinite(rawDelta) || rawDelta <= 0) {
      return NextResponse.json(
        { error: "secondsDelta must be a positive number" },
        { status: 400 }
      );
    }

    const secondsDelta = Math.max(1, Math.min(120, Math.round(rawDelta)));
    const userId = session.user.id;

    // Resolve actual course in DB if courseId is slug or code
    const dbCourse = await prisma.course.findFirst({
      where: {
        OR: [
          { id: courseIdInput },
          { slug: courseIdInput },
          { code: courseIdInput },
        ],
      },
      include: {
        modules: {
          include: { lessons: true },
        },
      },
    });

    const targetCourseId = dbCourse ? dbCourse.id : courseIdInput;

    // Resolve lessonId in DB
    let actualLesson = await prisma.lesson.findUnique({
      where: { id: lessonIdInput },
      select: { id: true, module: { select: { courseId: true } } },
    });

    if (!actualLesson && dbCourse) {
      for (const mod of dbCourse.modules) {
        const found = mod.lessons.find(
          (l) =>
            l.id === lessonIdInput ||
            l.title.toLowerCase() === lessonIdInput.toLowerCase() ||
            l.sortOrder === Number(lessonIdInput)
        );
        if (found) {
          actualLesson = { id: found.id, module: { courseId: dbCourse.id } };
          break;
        }
      }
    }

    if (!actualLesson) {
      return NextResponse.json(
        { error: "Lesson not found in curriculum" },
        { status: 404 }
      );
    }

    const now = new Date();
    const resolvedCourseId = actualLesson.module?.courseId || targetCourseId;

    const updated = await prisma.lessonProgress.upsert({
      where: {
        userId_lessonId: {
          userId,
          lessonId: actualLesson.id,
        },
      },
      create: {
        userId,
        lessonId: actualLesson.id,
        courseId: resolvedCourseId,
        watchTimeSeconds: secondsDelta,
        lastWatchedAt: now,
      },
      update: {
        watchTimeSeconds: { increment: secondsDelta },
        lastWatchedAt: now,
      },
      select: {
        id: true,
        watchTimeSeconds: true,
        lastWatchedAt: true,
      },
    });

    return NextResponse.json({
      success: true,
      watchTimeSeconds: updated.watchTimeSeconds,
    });
  } catch (error: unknown) {
    console.error("[Watch Time Telemetry Error]:", error);
    return NextResponse.json(
      {
        error: "Failed to record watch time",
        details: error instanceof Error ? error.message : String(error),
      },
      { status: 500 }
    );
  }
}

