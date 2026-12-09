import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/db";

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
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

    const { id } = await context.params;
    const announcementId = typeof id === "string" ? id.trim() : "";
    if (!announcementId) {
      return NextResponse.json(
        { error: "Announcement ID is required." },
        { status: 400 }
      );
    }

    const existing = await prisma.announcement.findUnique({
      where: { id: announcementId },
      select: {
        id: true,
        title: true,
        audienceType: true,
        authorId: true,
      },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Announcement not found." },
        { status: 404 }
      );
    }

    const role = String(dbUser.role).toUpperCase();
    const canDelete =
      role === "SUPER_ADMIN" ||
      role === "PROGRAM_ADMIN" ||
      existing.authorId === dbUser.id;

    if (!canDelete) {
      return NextResponse.json(
        { error: "You do not have permission to delete this announcement." },
        { status: 403 }
      );
    }

    await prisma.announcement.delete({
      where: { id: existing.id },
    });

    await prisma.auditLog.create({
      data: {
        actorId: dbUser.id,
        action: "ANNOUNCEMENT_DELETED",
        resource: `Announcement:${existing.id}`,
        targetType: "Announcement",
        targetId: existing.id,
        details: {
          title: existing.title,
          audienceType: existing.audienceType,
        },
      },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[DELETE /api/announcements/[id] Error]:", error);
    return NextResponse.json(
      { error: "Failed to delete announcement." },
      { status: 500 }
    );
  }
}

