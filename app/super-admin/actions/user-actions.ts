"use server";

import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/db";
import { Role } from "@prisma/client";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import { revalidatePath } from "next/cache";

export interface StaffActionResult {
  success: boolean;
  message?: string;
  error?: string;
}

const ALL_ASSIGNABLE_ROLES: Role[] = [
  Role.SUPER_ADMIN,
  Role.PROGRAM_ADMIN,
  Role.ADMIN,
  Role.INSTRUCTOR,
  Role.LP_EDITOR,
  Role.LEARNER,
  Role.STUDENT,
];

const STAFF_PROVISION_ROLES: Role[] = [
  Role.PROGRAM_ADMIN,
  Role.INSTRUCTOR,
  Role.SUPER_ADMIN,
  Role.LP_EDITOR,
];

async function requireSuperAdmin() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    throw new Error("Unauthorized: Authentication required.");
  }

  if (session.user.isSuspended) {
    throw new Error("Account suspended: Action denied.");
  }

  const currentRole = session.user.role;
  if (currentRole !== Role.SUPER_ADMIN && currentRole !== "SUPER_ADMIN") {
    throw new Error("Unauthorized: Super Admin privileges required.");
  }

  return session;
}

export async function createStaffAccount(formData: FormData): Promise<StaffActionResult> {
  try {
    const session = await requireSuperAdmin();

    const emailRaw = formData.get("email");
    const roleRaw = formData.get("role");

    if (!emailRaw || typeof emailRaw !== "string" || !emailRaw.trim()) {
      return { success: false, error: "Email address is required." };
    }
    const email = emailRaw.trim().toLowerCase();

    if (!email.includes("@") || !email.includes(".")) {
      return { success: false, error: "Please enter a valid email address." };
    }

    if (!roleRaw || typeof roleRaw !== "string") {
      return { success: false, error: "Role selection is required." };
    }
    const role = roleRaw.trim().toUpperCase() as Role;

    if (!STAFF_PROVISION_ROLES.includes(role)) {
      return {
        success: false,
        error: `Invalid staff role: ${roleRaw}. Allowed roles: PROGRAM_ADMIN, INSTRUCTOR, SUPER_ADMIN, LP_EDITOR.`,
      };
    }

    const existingUser = await prisma.user.findUnique({
      where: { email },
    });

    let resultMessage = "";

    if (existingUser) {
      if (existingUser.id === session.user.id && role !== Role.SUPER_ADMIN) {
        return {
          success: false,
          error: "Action blocked: You cannot demote your own active Super Admin account.",
        };
      }

      const updatedUser = await prisma.user.update({
        where: { email },
        data: { role },
        select: {
          id: true,
          email: true,
          role: true,
        },
      });

      await prisma.auditLog.create({
        data: {
          actorId: session.user.id,
          action: "STAFF_ROLE_CHANGED",
          resource: email,
          targetType: "User",
          targetId: updatedUser.id,
          details: {
            userId: updatedUser.id,
            email,
            previousRole: existingUser.role,
            newRole: role,
            performedBy: session.user.email || session.user.id,
            timestamp: new Date().toISOString(),
          },
        },
      });

      resultMessage = `Updated ${email} to ${role}.`;
    } else {
      const tempPassword = `Staff#${crypto.randomBytes(5).toString("hex")}!`;
      const salt = await bcrypt.genSalt(10);
      const passwordHash = await bcrypt.hash(tempPassword, salt);

      const newUser = await prisma.user.create({
        data: {
          email,
          passwordHash,
          role,
          isEmailVerified: true,
        },
        select: {
          id: true,
          email: true,
          role: true,
          createdAt: true,
        },
      });

      await prisma.auditLog.create({
        data: {
          actorId: session.user.id,
          action: "STAFF_CREATED",
          resource: email,
          targetType: "User",
          targetId: newUser.id,
          details: {
            createdUserId: newUser.id,
            email,
            role,
            temporaryPasswordGenerated: true,
            performedBy: session.user.email || session.user.id,
            timestamp: new Date().toISOString(),
          },
        },
      });

      resultMessage = `Provisioned ${email} as ${role}.`;
    }

    revalidatePath("/super-admin/users");
    revalidatePath("/super-admin");

    return { success: true, message: resultMessage };
  } catch (err: unknown) {
    console.error("[createStaffAccount Error]:", err);
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to provision staff account.",
    };
  }
}

export async function updateStaffRole(
  targetUserId: string,
  newRole: Role
): Promise<StaffActionResult> {
  try {
    const session = await requireSuperAdmin();

    if (!targetUserId) {
      return { success: false, error: "Target user ID is required." };
    }

    if (targetUserId === session.user.id) {
      return {
        success: false,
        error: "Action blocked: You cannot change or demote your own Super Admin role.",
      };
    }

    const normalizedRole = String(newRole).trim().toUpperCase() as Role;
    if (!ALL_ASSIGNABLE_ROLES.includes(normalizedRole)) {
      return { success: false, error: `Invalid role: ${String(newRole)}` };
    }

    const targetUser = await prisma.user.findUnique({
      where: { id: targetUserId },
      select: { id: true, email: true, name: true, role: true },
    });

    if (!targetUser) {
      return { success: false, error: "User account not found." };
    }

    if (targetUser.role === normalizedRole) {
      return { success: true, message: `${targetUser.email} already has role ${normalizedRole}.` };
    }

    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: targetUserId },
        data: { role: normalizedRole },
      });

      await tx.auditLog.create({
        data: {
          actorId: session.user.id,
          action: "STAFF_ROLE_CHANGED",
          resource: targetUser.email,
          targetType: "User",
          targetId: targetUser.id,
          details: {
            targetUserId: targetUser.id,
            email: targetUser.email,
            name: targetUser.name,
            previousRole: targetUser.role,
            newRole: normalizedRole,
            performedBy: session.user.email || session.user.id,
            timestamp: new Date().toISOString(),
          },
        },
      });
    });

    revalidatePath("/super-admin/users");
    revalidatePath("/super-admin");

    return {
      success: true,
      message: `Changed ${targetUser.email} role from ${targetUser.role} to ${normalizedRole}.`,
    };
  } catch (err: unknown) {
    console.error("[updateStaffRole Error]:", err);
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to update user role.",
    };
  }
}

export async function toggleUserSuspension(
  targetUserId: string,
  suspend: boolean,
  reason?: string
): Promise<StaffActionResult> {
  try {
    const session = await requireSuperAdmin();

    if (!targetUserId) {
      return { success: false, error: "Target user ID is required." };
    }

    if (targetUserId === session.user.id) {
      return {
        success: false,
        error: "Action blocked: You cannot suspend or lock out your own active account.",
      };
    }

    const targetUser = await prisma.user.findUnique({
      where: { id: targetUserId },
      select: { id: true, email: true, name: true, role: true, isSuspended: true },
    });

    if (!targetUser) {
      return { success: false, error: "User account not found." };
    }

    const cleanReason = reason?.trim() || null;

    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: targetUserId },
        data: {
          isSuspended: suspend,
          suspendedAt: suspend ? new Date() : null,
          suspendedReason: suspend ? cleanReason : null,
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: session.user.id,
          action: suspend ? "USER_SUSPENDED" : "USER_REACTIVATED",
          resource: targetUser.email,
          targetType: "User",
          targetId: targetUser.id,
          details: {
            targetUserId: targetUser.id,
            email: targetUser.email,
            name: targetUser.name,
            role: targetUser.role,
            reason: suspend ? cleanReason : null,
            performedBy: session.user.email || session.user.id,
            timestamp: new Date().toISOString(),
          },
        },
      });
    });

    revalidatePath("/super-admin/users");
    revalidatePath("/super-admin");

    return {
      success: true,
      message: suspend
        ? `${targetUser.email} has been suspended.`
        : `${targetUser.email} has been reactivated.`,
    };
  } catch (err: unknown) {
    console.error("[toggleUserSuspension Error]:", err);
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to update suspension status.",
    };
  }
}

export async function deleteStaffAccount(
  targetUserId: string
): Promise<StaffActionResult> {
  try {
    const session = await requireSuperAdmin();

    if (!targetUserId) {
      return { success: false, error: "Target user ID is required." };
    }

    if (targetUserId === session.user.id) {
      return {
        success: false,
        error: "Action blocked: You cannot delete your own active Super Admin account.",
      };
    }

    const targetUser = await prisma.user.findUnique({
      where: { id: targetUserId },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
      },
    });

    if (!targetUser) {
      return { success: false, error: "User account not found." };
    }

    let reassignedCount = 0;

    await prisma.$transaction(async (tx) => {
      const reassigned = await tx.course.updateMany({
        where: { instructorId: targetUserId },
        data: { instructorId: session.user.id },
      });
      reassignedCount = reassigned.count;

      // Detach actorId on historical AuditLogs so deletion never hits FK restrictions
      await tx.auditLog.updateMany({
        where: { actorId: targetUserId },
        data: { actorId: null },
      });

      // Remove any OTP tokens tied to this email
      await tx.otpVerification.deleteMany({
        where: { email: targetUser.email },
      });

      await tx.user.delete({
        where: { id: targetUserId },
      });

      await tx.auditLog.create({
        data: {
          actorId: session.user.id,
          action: "USER_DELETED",
          resource: targetUser.email,
          targetType: "User",
          targetId: targetUserId,
          details: {
            deletedUserId: targetUserId,
            email: targetUser.email,
            name: targetUser.name,
            formerRole: targetUser.role,
            reassignedCoursesCount: reassignedCount,
            reassignedToUserId: session.user.id,
            performedBy: session.user.email || session.user.id,
            timestamp: new Date().toISOString(),
          },
        },
      });
    });

    revalidatePath("/super-admin/users");
    revalidatePath("/super-admin");
    revalidatePath("/admin");
    revalidatePath("/program-admin");

    return {
      success: true,
      message: `Permanently deleted ${targetUser.email}. ${reassignedCount} ${
        reassignedCount === 1 ? "course was" : "courses were"
      } reassigned to your Super Admin account.`,
    };
  } catch (err: unknown) {
    console.error("[deleteStaffAccount Error]:", err);
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to delete user account.",
    };
  }
}
