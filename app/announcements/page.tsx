import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import prisma from "@/lib/db";
import { Role } from "@prisma/client";
import {
  ANNOUNCEMENT_CREATOR_ROLES,
  STAFF_ROLES,
  getVisibleAnnouncementsForUser,
} from "@/lib/announcements";
import { resolveSafeReturnUrl } from "@/lib/navigation";
import AnnouncementsClient, {
  SelectableCourseOption,
} from "@/components/announcements/AnnouncementsClient";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata = {
  title: "Announcements & Notifications | Subway Schools",
  description:
    "View platform notices, course updates, and broadcast targeted announcements.",
};

interface AnnouncementsPageProps {
  searchParams?: Promise<{
    from?: string | string[];
    open?: string | string[];
  }>;
}

export default async function AnnouncementsPage({
  searchParams,
}: AnnouncementsPageProps) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    redirect("/login?redirect=/announcements");
  }

  if (session.user.isSuspended) {
    redirect("/login?error=AccountSuspended");
  }

  const dbUser = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      isSuspended: true,
    },
  });

  if (!dbUser || dbUser.isSuspended) {
    redirect("/login?error=AccountSuspended");
  }

  const userRole = String(dbUser.role).toUpperCase();
  const resolvedParams = searchParams ? await searchParams : {};
  const rawFrom =
    typeof resolvedParams.from === "string" ? resolvedParams.from : null;
  const initialOpenId =
    typeof resolvedParams.open === "string" ? resolvedParams.open : null;

  const backLink = resolveSafeReturnUrl(userRole, rawFrom, "announcements");
  const { announcements, unreadCount } = await getVisibleAnnouncementsForUser(
    dbUser.id,
    userRole
  );

  const canCompose = ANNOUNCEMENT_CREATOR_ROLES.has(userRole);
  const isInstructor = userRole === "INSTRUCTOR";

  let selectableCourses: SelectableCourseOption[] = [];
  let audienceCounts = {
    allUsers: 0,
    allStudents: 0,
    staffOnly: 0,
  };

  if (canCompose) {
    const coursesPromise = prisma.course.findMany({
      where: isInstructor ? { instructorId: dbUser.id } : undefined,
      orderBy: [{ order: "asc" }, { title: "asc" }],
      select: {
        id: true,
        code: true,
        title: true,
        status: true,
        enrollments: {
          where: {
            status: { in: ["ACTIVE", "COMPLETED"] },
            user: { isSuspended: false },
          },
          select: {
            userId: true,
          },
        },
      },
    });

    const [coursesRows, allUsersCount, allStudentsCount, staffCount] =
      await Promise.all([
        coursesPromise,
        isInstructor
          ? Promise.resolve(0)
          : prisma.user.count({ where: { isSuspended: false } }),
        isInstructor
          ? Promise.resolve(0)
          : prisma.user.count({
              where: {
                isSuspended: false,
                role: { in: [Role.STUDENT, Role.LEARNER] },
              },
            }),
        isInstructor
          ? Promise.resolve(0)
          : prisma.user.count({
              where: {
                isSuspended: false,
                role: { in: STAFF_ROLES },
              },
            }),
      ]);

    selectableCourses = coursesRows.map((c) => {
      const uniqueStudentIds = Array.from(
        new Set(c.enrollments.map((e) => e.userId))
      );
      return {
        id: c.id,
        code: c.code,
        title: c.title,
        status: String(c.status),
        enrolledCount: uniqueStudentIds.length,
        enrolledUserIds: uniqueStudentIds,
      };
    });

    audienceCounts = {
      allUsers: allUsersCount,
      allStudents: allStudentsCount,
      staffOnly: staffCount,
    };
  }

  return (
    <AnnouncementsClient
      initialAnnouncements={announcements}
      initialUnreadCount={unreadCount}
      initialOpenId={initialOpenId}
      currentUser={{
        id: dbUser.id,
        name: dbUser.name || dbUser.email,
        role: userRole,
      }}
      backLink={backLink}
      canCompose={canCompose}
      selectableCourses={selectableCourses}
      audienceCounts={audienceCounts}
    />
  );
}

