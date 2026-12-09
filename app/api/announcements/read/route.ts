import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/db";
import { getVisibleAnnouncementsForUser } from "@/lib/announcements";

export async function PATCH(req: NextRequest) {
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

    const body = await req.json().catch(() => ({}));
    const markAll = Boolean(body?.markAll);
    const announcementId =
      typeof body?.announcementId === "string"
        ? body.announcementId.trim()
        : "";

    if (!markAll && !announcementId) {
      return NextResponse.json(
        { error: "Provide announcementId or markAll: true." },
        { status: 400 }
      );
    }

    const visible = await getVisibleAnnouncementsForUser(
      dbUser.id,
      String(dbUser.role)
    );

    if (markAll) {
      const unreadIds = visible.announcements
        .filter((item) => !item.isRead)
        .map((item) => item.id);

      if (unreadIds.length > 0) {
        await prisma.announcementRead.createMany({
          data: unreadIds.map((id) => ({
            announcementId: id,
            userId: dbUser.id,
          })),
          skipDuplicates: true,
        });
      }

      return NextResponse.json({
        success: true,
        unreadCount: 0,
      });
    }

    const isVisible = visible.announcements.some(
      (item) => item.id === announcementId
    );
    if (!isVisible) {
      return NextResponse.json(
        { error: "Announcement not found." },
        { status: 404 }
      );
    }

    await prisma.announcementRead.upsert({
      where: {
        announcementId_userId: {
          announcementId,
          userId: dbUser.id,
        },
      },
      update: {},
      create: {
        announcementId,
        userId: dbUser.id,
      },
    });

    const unreadCount = visible.announcements.filter(
      (item) => !item.isRead && item.id !== announcementId
    ).length;

    return NextResponse.json({
      success: true,
      unreadCount,
    });
  } catch (error) {
    console.error("[PATCH /api/announcements/read Error]:", error);
    return NextResponse.json(
      { error: "Failed to mark announcements as read." },
      { status: 500 }
    );
  }
}

