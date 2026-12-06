import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/db";
import { revalidatePath } from "next/cache";

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions);

    // 1. Authentication & Authorization Check
    const role = session?.user?.role;
    const isAuthorized =
      role === "ADMIN" ||
      role === "PROGRAM_ADMIN" ||
      role === "SUPER_ADMIN" ||
      role === "INSTRUCTOR" ||
      role === "DIRECTOR";

    if (!session?.user || !isAuthorized || session.user.isSuspended) {
      return NextResponse.json(
        { error: session?.user?.isSuspended ? "Account suspended." : "Unauthorized. Admin or Director privileges required." },
        { status: 403 }
      );
    }

    const { id } = await params;
    if (!id) {
      return NextResponse.json(
        { error: "Course ID is required" },
        { status: 400 }
      );
    }

    // 2. Verify course existence (search by id, slug, or code)
    const course = await prisma.course.findFirst({
      where: {
        OR: [
          { id },
          { slug: id },
          { code: id },
        ],
      },
    });

    if (!course) {
      // Mock / static dummy course or already purged from database
      return NextResponse.json(
        {
          success: true,
          message: "Course removed",
          deletedId: id,
        },
        { status: 200 }
      );
    }

    const isInstructor = role === "INSTRUCTOR";
    if (isInstructor && course.instructorId !== session.user.id) {
      return NextResponse.json(
        { error: "Forbidden: You may only delete courses authored by you." },
        { status: 403 }
      );
    }

    if (isInstructor && (course.isPublished || course.status === "PUBLISHED")) {
      return NextResponse.json(
        { error: "Cannot delete this course: it has already been approved by an administrator." },
        { status: 400 }
      );
    }

    // 3. Delete course and log audit trail
    await prisma.$transaction(async (tx) => {
      await tx.course.delete({
        where: { id: course.id },
      });

      if (session.user.id && session.user.id !== "seed-admin-01") {
        await tx.auditLog.create({
          data: {
            actorId: session.user.id,
            action: "COURSE_DELETED",
            resource: course.code || course.id,
            targetType: "Course",
            targetId: course.id,
            details: {
              courseId: course.id,
              code: course.code,
              title: course.title,
              slug: course.slug,
              deletedBy: session.user.email || session.user.id,
              role: String(role || ""),
              timestamp: new Date().toISOString(),
            },
          },
        });
      }
    });

    try {
      revalidatePath("/");
      revalidatePath("/courses");
      revalidatePath("/admin");
      revalidatePath("/program-admin");
      if (course.slug) {
        revalidatePath(`/courses/${course.slug}`);
      }
    } catch (e) {
      console.warn("Revalidation warning in course delete:", e);
    }

    return NextResponse.json(
      {
        success: true,
        message: "Course removed",
        deletedId: course.id,
      },
      { status: 200 }
    );
  } catch (error: unknown) {
    console.error("Error deleting course in Admin Studio:", error);
    return NextResponse.json(
      {
        error: "Failed to delete course",
        details: error instanceof Error ? error.message : "Internal server error",
      },
      { status: 500 }
    );
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions);

    const role = session?.user?.role;
    const isAuthorized =
      role === "ADMIN" ||
      role === "PROGRAM_ADMIN" ||
      role === "SUPER_ADMIN" ||
      role === "INSTRUCTOR" ||
      role === "DIRECTOR";

    if (!session?.user || !isAuthorized || session.user.isSuspended) {
      return NextResponse.json(
        { error: session?.user?.isSuspended ? "Account suspended." : "Unauthorized. Admin or Instructor privileges required." },
        { status: 403 }
      );
    }

    const { id } = await params;
    if (!id) {
      return NextResponse.json(
        { error: "Course ID is required" },
        { status: 400 }
      );
    }

    let course = await prisma.course.findUnique({
      where: { id },
    });

    if (!course) {
      course = await prisma.course.findUnique({
        where: { slug: id },
      });
    }

    if (!course) {
      return NextResponse.json(
        { error: "Course not found" },
        { status: 404 }
      );
    }

    const isInstructor = role === "INSTRUCTOR";
    if (isInstructor && course.instructorId !== session.user.id) {
      return NextResponse.json(
        { error: "Forbidden: You may only modify courses authored by you." },
        { status: 403 }
      );
    }

    const body = await req.json();
    const updateData: Record<string, unknown> = {};

    if (body.targetAudience !== undefined) {
      updateData.targetAudience = Array.isArray(body.targetAudience)
        ? body.targetAudience.map((item: unknown) => String(item).trim()).filter(Boolean)
        : [];
    }

    if (body.requirements !== undefined) {
      updateData.requirements = Array.isArray(body.requirements)
        ? body.requirements.map((item: unknown) => String(item).trim()).filter(Boolean)
        : [];
    }

    if (body.title !== undefined) updateData.title = String(body.title).trim();
    if (body.subtitle !== undefined) updateData.subtitle = body.subtitle ? String(body.subtitle).trim() : null;
    if (body.description !== undefined) updateData.description = String(body.description).trim();
    if (body.level !== undefined) updateData.level = body.level;
    if (body.deliveryType !== undefined) updateData.deliveryType = body.deliveryType;
    if (body.contactHours !== undefined) updateData.contactHours = Number(body.contactHours) || 40;
    if (body.price !== undefined) updateData.price = Number(body.price) || 0;
    if (body.originalPrice !== undefined) updateData.originalPrice = body.originalPrice !== "" && body.originalPrice != null ? Number(body.originalPrice) : null;
    if (!isInstructor) {
      if (body.status !== undefined) updateData.status = body.status;
      if (body.isPublished !== undefined) updateData.isPublished = Boolean(body.isPublished);
    }
    if (body.thumbnailUrl !== undefined) updateData.thumbnailUrl = body.thumbnailUrl;
    else if (body.imageUrl !== undefined) updateData.thumbnailUrl = body.imageUrl;
    if (body.promoVideoUrl !== undefined) updateData.promoVideoUrl = body.promoVideoUrl ? String(body.promoVideoUrl).trim() : null;
    if (body.badge !== undefined) updateData.badge = body.badge ? String(body.badge).trim() : null;
    if (body.instructorName !== undefined) updateData.instructorName = body.instructorName ? String(body.instructorName).trim() : "Engr. Asanga";
    if (body.whatYoullLearn !== undefined) {
      updateData.whatYoullLearn = JSON.stringify(Array.isArray(body.whatYoullLearn) ? body.whatYoullLearn : []);
    }
    if (body.includesList !== undefined) {
      updateData.includesList = JSON.stringify(Array.isArray(body.includesList) ? body.includesList : []);
    }

    const updated = await prisma.course.update({
      where: { id: course.id },
      data: updateData,
    });

    if (session.user.id && session.user.id !== "seed-admin-01") {
      await prisma.auditLog.create({
        data: {
          actorId: session.user.id,
          action: "COURSE_UPDATED",
          resource: updated.code || updated.id,
          targetType: "Course",
          targetId: updated.id,
          details: {
            courseId: updated.id,
            code: updated.code,
            title: updated.title,
            status: updated.status,
            isPublished: updated.isPublished,
            updatedBy: session.user.email || session.user.id,
            role: String(role || ""),
            timestamp: new Date().toISOString(),
          },
        },
      }).catch(() => {});
    }

    try {
      revalidatePath("/");
      revalidatePath("/courses");
      revalidatePath("/admin");
      revalidatePath("/program-admin");
      if (updated.slug) {
        revalidatePath(`/courses/${updated.slug}`);
      }
      if (course.slug && course.slug !== updated.slug) {
        revalidatePath(`/courses/${course.slug}`);
      }
    } catch (e) {
      console.warn("Revalidation warning in course update:", e);
    }

    return NextResponse.json({
      success: true,
      course: updated,
      message: "Course updated successfully",
    });
  } catch (error: unknown) {
    console.error("Error updating course:", error);
    return NextResponse.json(
      { error: "Failed to update course", details: error instanceof Error ? error.message : "Internal server error" },
      { status: 500 }
    );
  }
}

export async function PUT(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  return PATCH(req, context);
}
