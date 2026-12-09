import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/db";
import {
  AnnouncementAudience,
  AnnouncementPriority,
} from "@prisma/client";
import {
  ANNOUNCEMENT_CREATOR_ROLES,
  getVisibleAnnouncementsForUser,
  resolveAnnouncementRecipients,
  sendAnnouncementEmails,
} from "@/lib/announcements";

function formatAudienceSummary(
  audienceType: AnnouncementAudience,
  courseTitles: string[]
): string {
  switch (audienceType) {
    case AnnouncementAudience.ALL_USERS:
      return "All Users";
    case AnnouncementAudience.ALL_STUDENTS:
      return "All Students";
    case AnnouncementAudience.STAFF_ONLY:
      return "Staff Only";
    case AnnouncementAudience.SPECIFIC_COURSE:
      return courseTitles.length > 0
        ? `Course(s): ${courseTitles.join(", ")}`
        : "Specific Course(s)";
  }
}

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (session.user.isSuspended) {
      return NextResponse.json(
        { error: "Account is suspended." },
        { status: 403 }
      );
    }

    const dbUser = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { id: true, role: true, isSuspended: true },
    });

    if (!dbUser || dbUser.isSuspended) {
      return NextResponse.json(
        { error: "Account is suspended or inactive." },
        { status: 403 }
      );
    }

    const result = await getVisibleAnnouncementsForUser(
      dbUser.id,
      String(dbUser.role)
    );

    return NextResponse.json(result);
  } catch (error) {
    console.error("[GET /api/announcements Error]:", error);
    return NextResponse.json(
      { error: "Failed to load announcements." },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (session.user.isSuspended) {
      return NextResponse.json(
        { error: "Account is suspended." },
        { status: 403 }
      );
    }

    const dbUser = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { id: true, name: true, email: true, role: true, isSuspended: true },
    });

    if (!dbUser || dbUser.isSuspended) {
      return NextResponse.json(
        { error: "Account is suspended or inactive." },
        { status: 403 }
      );
    }

    const userRole = String(dbUser.role).toUpperCase();
    if (!ANNOUNCEMENT_CREATOR_ROLES.has(userRole)) {
      return NextResponse.json(
        { error: "You do not have permission to send announcements." },
        { status: 403 }
      );
    }

    const bodyJson = await req.json().catch(() => null);
    if (!bodyJson || typeof bodyJson !== "object") {
      return NextResponse.json(
        { error: "Invalid request payload." },
        { status: 400 }
      );
    }

    const title =
      typeof bodyJson.title === "string" ? bodyJson.title.trim() : "";
    const messageBody =
      typeof bodyJson.body === "string" ? bodyJson.body.trim() : "";
    const rawPriority =
      typeof bodyJson.priority === "string"
        ? bodyJson.priority.trim().toUpperCase()
        : "NORMAL";
    const rawAudience =
      typeof bodyJson.audienceType === "string"
        ? bodyJson.audienceType.trim().toUpperCase()
        : "";
    const rawTargetCourseIds: unknown[] = Array.isArray(bodyJson.targetCourseIds)
      ? bodyJson.targetCourseIds
      : [];
    const targetCourseIds = Array.from(
      new Set(
        rawTargetCourseIds
          .filter((id): id is string => typeof id === "string")
          .map((id) => id.trim())
          .filter(Boolean)
      )
    );
    const sendEmail = Boolean(bodyJson.sendEmail);

    if (!title) {
      return NextResponse.json(
        { error: "Announcement title is required." },
        { status: 400 }
      );
    }

    if (!messageBody) {
      return NextResponse.json(
        { error: "Announcement message is required." },
        { status: 400 }
      );
    }

    const validPriorities = new Set<string>(Object.values(AnnouncementPriority));
    if (!validPriorities.has(rawPriority)) {
      return NextResponse.json(
        { error: "Invalid announcement priority." },
        { status: 400 }
      );
    }
    const priority = rawPriority as AnnouncementPriority;

    const validAudiences = new Set<string>(Object.values(AnnouncementAudience));
    if (!validAudiences.has(rawAudience)) {
      return NextResponse.json(
        { error: "Invalid target audience." },
        { status: 400 }
      );
    }
    const audienceType = rawAudience as AnnouncementAudience;

    // Strict RBAC scoping for Instructors
    if (userRole === "INSTRUCTOR") {
      if (audienceType !== AnnouncementAudience.SPECIFIC_COURSE) {
        return NextResponse.json(
          {
            error:
              "Instructors can only send announcements to specific courses they teach.",
          },
          { status: 403 }
        );
      }
    }

    let targetCourses: { id: string; code: string; title: string; instructorId: string | null }[] = [];

    if (audienceType === AnnouncementAudience.SPECIFIC_COURSE) {
      if (targetCourseIds.length === 0) {
        return NextResponse.json(
          { error: "Please select at least one target course." },
          { status: 400 }
        );
      }

      targetCourses = await prisma.course.findMany({
        where: { id: { in: targetCourseIds } },
        select: { id: true, code: true, title: true, instructorId: true },
      });

      if (targetCourses.length !== targetCourseIds.length) {
        return NextResponse.json(
          { error: "One or more selected courses could not be found." },
          { status: 400 }
        );
      }

      if (userRole === "INSTRUCTOR") {
        const hasUnauthorizedCourse = targetCourses.some(
          (course) => course.instructorId !== dbUser.id
        );
        if (hasUnauthorizedCourse) {
          return NextResponse.json(
            {
              error:
                "You can only send announcements to courses assigned to you.",
            },
            { status: 403 }
          );
        }
      }
    }

    const normalizedCourseIds =
      audienceType === AnnouncementAudience.SPECIFIC_COURSE
        ? targetCourseIds
        : [];
    const courseTitles = targetCourses.map((c) => `${c.code}: ${c.title}`);

    const recipients = await resolveAnnouncementRecipients(
      audienceType,
      normalizedCourseIds
    );

    const authorName = dbUser.name?.trim() || dbUser.email;

    const created = await prisma.announcement.create({
      data: {
        title,
        body: messageBody,
        priority,
        audienceType,
        targetCourseIds: normalizedCourseIds,
        authorId: dbUser.id,
        authorName,
        authorRole: userRole,
        sendEmail,
        recipientCount: recipients.length,
        emailSentCount: 0,
      },
    });

    // Auto-mark as read for the author
    await prisma.announcementRead.upsert({
      where: {
        announcementId_userId: {
          announcementId: created.id,
          userId: dbUser.id,
        },
      },
      update: {},
      create: {
        announcementId: created.id,
        userId: dbUser.id,
      },
    });

    let emailSentCount = 0;
    if (sendEmail && recipients.length > 0) {
      emailSentCount = await sendAnnouncementEmails(
        recipients,
        {
          id: created.id,
          title: created.title,
          body: created.body,
          priority: created.priority,
          authorName: created.authorName,
          authorRole: created.authorRole,
        },
        courseTitles
      );

      await prisma.announcement.update({
        where: { id: created.id },
        data: { emailSentCount },
      });
    }

    const audienceSummary = formatAudienceSummary(audienceType, courseTitles);

    await prisma.auditLog.create({
      data: {
        actorId: dbUser.id,
        action: "ANNOUNCEMENT_CREATED",
        resource: `Announcement:${created.id}`,
        targetType: "Announcement",
        targetId: created.id,
        details: {
          title: `${created.title} (${audienceSummary})`,
          audienceType,
          priority,
          recipientCount: recipients.length,
          emailSentCount,
        },
      },
    });

    return NextResponse.json(
      {
        success: true,
        announcement: {
          id: created.id,
          title: created.title,
          body: created.body,
          priority: created.priority,
          audienceType: created.audienceType,
          targetCourseIds: created.targetCourseIds,
          targetCourses: targetCourses.map((c) => ({
            id: c.id,
            code: c.code,
            title: c.title,
          })),
          authorId: created.authorId,
          authorName: created.authorName,
          authorRole: created.authorRole,
          sendEmail: created.sendEmail,
          recipientCount: recipients.length,
          emailSentCount,
          isRead: true,
          createdAt: created.createdAt.toISOString(),
          updatedAt: created.updatedAt.toISOString(),
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("[POST /api/announcements Error]:", error);
    return NextResponse.json(
      { error: "Failed to publish announcement." },
      { status: 500 }
    );
  }
}

