import prisma from "@/lib/db";
import { sendEmail } from "@/lib/email";
import {
  AnnouncementAudience,
  AnnouncementPriority,
  Prisma,
  Role,
} from "@prisma/client";

export const STAFF_ROLES: Role[] = [
  Role.SUPER_ADMIN,
  Role.PROGRAM_ADMIN,
  Role.ADMIN,
  Role.INSTRUCTOR,
  Role.LP_EDITOR,
];

export const ANNOUNCEMENT_CREATOR_ROLES = new Set<string>([
  "SUPER_ADMIN",
  "PROGRAM_ADMIN",
  "ADMIN",
  "INSTRUCTOR",
]);

export interface AnnouncementRecipient {
  id: string;
  email: string;
  name: string | null;
}

export interface TargetCourseSummary {
  id: string;
  code: string;
  title: string;
}

export interface SerializedAnnouncement {
  id: string;
  title: string;
  body: string;
  priority: "NORMAL" | "IMPORTANT" | "URGENT";
  audienceType: "ALL_USERS" | "ALL_STUDENTS" | "SPECIFIC_COURSE" | "STAFF_ONLY";
  targetCourseIds: string[];
  targetCourses: TargetCourseSummary[];
  authorId: string | null;
  authorName: string;
  authorRole: string;
  sendEmail: boolean;
  recipientCount: number;
  emailSentCount: number;
  isRead: boolean;
  createdAt: string;
  updatedAt: string;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatRoleDisplay(role: string): string {
  return role
    .split("_")
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(" ");
}

/**
 * Resolves all non-suspended user recipients for a given audience type and optional course list.
 */
export async function resolveAnnouncementRecipients(
  audienceType: AnnouncementAudience,
  targetCourseIds: string[] = []
): Promise<AnnouncementRecipient[]> {
  if (audienceType === AnnouncementAudience.ALL_USERS) {
    return prisma.user.findMany({
      where: { isSuspended: false },
      select: { id: true, email: true, name: true },
    });
  }

  if (audienceType === AnnouncementAudience.ALL_STUDENTS) {
    return prisma.user.findMany({
      where: {
        isSuspended: false,
        role: { in: [Role.STUDENT, Role.LEARNER] },
      },
      select: { id: true, email: true, name: true },
    });
  }

  if (audienceType === AnnouncementAudience.STAFF_ONLY) {
    return prisma.user.findMany({
      where: {
        isSuspended: false,
        role: { in: STAFF_ROLES },
      },
      select: { id: true, email: true, name: true },
    });
  }

  const uniqueCourseIds = Array.from(
    new Set(targetCourseIds.map((id) => id.trim()).filter(Boolean))
  );

  if (uniqueCourseIds.length === 0) {
    return [];
  }

  return prisma.user.findMany({
    where: {
      isSuspended: false,
      enrollments: {
        some: {
          courseId: { in: uniqueCourseIds },
          status: { in: ["ACTIVE", "COMPLETED"] },
        },
      },
    },
    select: { id: true, email: true, name: true },
  });
}

/**
 * Returns all announcements visible to the user (plus authored announcements),
 * resolved course titles, read state, and total unread count.
 */
export async function getVisibleAnnouncementsForUser(
  userId: string,
  role: string
): Promise<{
  announcements: SerializedAnnouncement[];
  unreadCount: number;
}> {
  const normalizedRole = (role || "").toUpperCase();
  const isStudent = normalizedRole === "STUDENT" || normalizedRole === "LEARNER";
  const isStaff = STAFF_ROLES.some((r) => r === normalizedRole);

  const [enrollments, taughtCourses] = await Promise.all([
    prisma.enrollment.findMany({
      where: {
        userId,
        status: { in: ["ACTIVE", "COMPLETED"] },
      },
      select: { courseId: true },
    }),
    normalizedRole === "INSTRUCTOR"
      ? prisma.course.findMany({
          where: { instructorId: userId },
          select: { id: true },
        })
      : Promise.resolve([]),
  ]);

  const enrolledCourseIds = enrollments.map((e) => e.courseId);
  const instructedCourseIds = taughtCourses.map((c) => c.id);
  const relevantCourseIds = Array.from(
    new Set([...enrolledCourseIds, ...instructedCourseIds])
  );

  const visibilityClauses: Prisma.AnnouncementWhereInput[] = [
    { authorId: userId },
    { audienceType: AnnouncementAudience.ALL_USERS },
  ];

  if (isStudent) {
    visibilityClauses.push({ audienceType: AnnouncementAudience.ALL_STUDENTS });
  }

  if (isStaff) {
    visibilityClauses.push({ audienceType: AnnouncementAudience.STAFF_ONLY });
  }

  if (relevantCourseIds.length > 0) {
    visibilityClauses.push({
      audienceType: AnnouncementAudience.SPECIFIC_COURSE,
      targetCourseIds: { hasSome: relevantCourseIds },
    });
  }

  const rows = await prisma.announcement.findMany({
    where: {
      OR: visibilityClauses,
    },
    include: {
      reads: {
        where: { userId },
        select: { id: true },
      },
    },
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  const allTargetCourseIds = Array.from(
    new Set(rows.flatMap((row) => row.targetCourseIds || []))
  );

  const courses =
    allTargetCourseIds.length > 0
      ? await prisma.course.findMany({
          where: { id: { in: allTargetCourseIds } },
          select: { id: true, code: true, title: true },
        })
      : [];

  const courseMap = new Map<string, TargetCourseSummary>(
    courses.map((c) => [c.id, { id: c.id, code: c.code, title: c.title }])
  );

  const announcements: SerializedAnnouncement[] = rows.map((row) => {
    const targetCourses = (row.targetCourseIds || [])
      .map((id) => courseMap.get(id))
      .filter((c): c is TargetCourseSummary => Boolean(c));

    return {
      id: row.id,
      title: row.title,
      body: row.body,
      priority: row.priority,
      audienceType: row.audienceType,
      targetCourseIds: row.targetCourseIds || [],
      targetCourses,
      authorId: row.authorId,
      authorName: row.authorName,
      authorRole: row.authorRole,
      sendEmail: row.sendEmail,
      recipientCount: row.recipientCount,
      emailSentCount: row.emailSentCount,
      isRead: row.reads.length > 0,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  });

  const unreadCount = announcements.reduce(
    (count, item) => (item.isRead ? count : count + 1),
    0
  );

  return { announcements, unreadCount };
}

function getEmailTemplateHtml({
  recipientName,
  title,
  body,
  priority,
  authorName,
  authorRole,
  courseTitles,
  announcementsUrl,
}: {
  recipientName?: string | null;
  title: string;
  body: string;
  priority: AnnouncementPriority;
  authorName: string;
  authorRole: string;
  courseTitles: string[];
  announcementsUrl: string;
}): string {
  const priorityColors: Record<
    AnnouncementPriority,
    { bg: string; text: string; border: string; label: string }
  > = {
    NORMAL: {
      bg: "#eff6ff",
      text: "#1d4ed8",
      border: "#bfdbfe",
      label: "ANNOUNCEMENT",
    },
    IMPORTANT: {
      bg: "#fffbeb",
      text: "#b45309",
      border: "#fde68a",
      label: "IMPORTANT NOTICE",
    },
    URGENT: {
      bg: "#fef2f2",
      text: "#b91c1c",
      border: "#fecaca",
      label: "URGENT UPDATE",
    },
  };

  const badge = priorityColors[priority] || priorityColors.NORMAL;
  const greeting = recipientName?.trim()
    ? `Hello ${escapeHtml(recipientName.trim())},`
    : "Hello,";
  const escapedBody = escapeHtml(body).replace(/\r?\n/g, "<br />");
  const targetCourseText =
    courseTitles.length > 0
      ? `<p style="margin: 0 0 14px 0; font-size: 13px; color: #475569;"><strong>Related Course${
          courseTitles.length > 1 ? "s" : ""
        }:</strong> ${escapeHtml(courseTitles.join(", "))}</p>`
      : "";

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)} — Subway Schools</title>
</head>
<body style="margin: 0; padding: 0; background-color: #f8fafc; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #0f172a;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #f8fafc; padding: 36px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" style="max-width: 600px; background-color: #ffffff; border: 1px solid #e2e8f0; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 16px rgba(15, 23, 42, 0.06);">
          <tr>
            <td style="padding: 24px 28px; background-color: #ffffff; border-bottom: 1px solid #e2e8f0;">
              <span style="display: inline-block; padding: 4px 10px; border-radius: 999px; font-size: 11px; font-weight: 700; letter-spacing: 0.06em; background-color: ${badge.bg}; color: ${badge.text}; border: 1px solid ${badge.border}; margin-bottom: 12px;">
                ${badge.label}
              </span>
              <h1 style="margin: 0; font-size: 22px; line-height: 1.3; font-weight: 800; color: #0f172a;">
                ${escapeHtml(title)}
              </h1>
              <p style="margin: 8px 0 0 0; font-size: 13px; color: #64748b;">
                From <strong style="color: #0f172a;">${escapeHtml(authorName)}</strong> (${escapeHtml(
                  formatRoleDisplay(authorRole)
                )}) · Subway Schools
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding: 26px 28px; font-size: 15px; line-height: 1.65; color: #334155;">
              <p style="margin: 0 0 14px 0;">${greeting}</p>
              ${targetCourseText}
              <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 18px; color: #1e293b; margin-bottom: 24px;">
                ${escapedBody}
              </div>
              <table role="presentation" cellspacing="0" cellpadding="0">
                <tr>
                  <td style="border-radius: 10px; background-color: #2B82C9;">
                    <a href="${announcementsUrl}" target="_blank" rel="noopener noreferrer" style="display: inline-block; padding: 12px 22px; font-size: 14px; font-weight: 700; color: #ffffff; text-decoration: none;">
                      View in Subway Schools Announcements
                    </a>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding: 16px 28px; background-color: #f8fafc; border-top: 1px solid #e2e8f0; font-size: 12px; color: #64748b;">
              You received this announcement based on your Subway Schools portal membership.
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

/**
 * Dispatches Light Mode HTML email notifications in chunks of 10 using the existing mailer.
 * Never throws if individual sends fail; returns exact count of succeeded sends.
 */
export async function sendAnnouncementEmails(
  recipients: AnnouncementRecipient[],
  announcement: {
    id: string;
    title: string;
    body: string;
    priority: AnnouncementPriority;
    authorName: string;
    authorRole: string;
  },
  courseTitles: string[] = []
): Promise<number> {
  if (!recipients || recipients.length === 0) return 0;

  const baseUrl = (
    process.env.NEXTAUTH_URL ||
    process.env.NEXT_PUBLIC_APP_URL ||
    "https://www.subwayschools.com"
  ).replace(/\/+$/, "");
  const announcementsUrl = `${baseUrl}/announcements?open=${encodeURIComponent(
    announcement.id
  )}`;

  const prefix =
    announcement.priority === AnnouncementPriority.URGENT
      ? "[URGENT] "
      : announcement.priority === AnnouncementPriority.IMPORTANT
      ? "[Important] "
      : "";
  const subject = `${prefix}${announcement.title} — Subway Schools`;

  let emailSentCount = 0;
  const CHUNK_SIZE = 10;

  for (let i = 0; i < recipients.length; i += CHUNK_SIZE) {
    const chunk = recipients.slice(i, i + CHUNK_SIZE);
    const results = await Promise.allSettled(
      chunk.map((recipient) =>
        sendEmail({
          to: recipient.email,
          subject,
          html: getEmailTemplateHtml({
            recipientName: recipient.name,
            title: announcement.title,
            body: announcement.body,
            priority: announcement.priority,
            authorName: announcement.authorName,
            authorRole: announcement.authorRole,
            courseTitles,
            announcementsUrl,
          }),
        })
      )
    );

    for (const res of results) {
      if (res.status === "fulfilled") {
        emailSentCount++;
      }
    }
  }

  return emailSentCount;
}

