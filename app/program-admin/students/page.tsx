import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import prisma from "@/lib/db";
import { Role } from "@prisma/client";
import StudentsManagementClient, { 
  RegisteredUser, 
  PaidEnrollment 
} from "@/components/admin/StudentsManagementClient";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function ProgramAdminStudentsPage() {
  // 1. Route Security: Require NextAuth session with authorized role
  const session = await getServerSession(authOptions);

  if (!session || !session.user) {
    redirect("/login?callbackUrl=/program-admin/students");
  }

  const role = session.user.role;
  const isAuthorized =
    role === Role.PROGRAM_ADMIN ||
    role === "PROGRAM_ADMIN" ||
    role === Role.SUPER_ADMIN ||
    role === "SUPER_ADMIN" ||
    role === Role.ADMIN ||
    role === "ADMIN" ||
    role === Role.INSTRUCTOR ||
    role === "INSTRUCTOR" ||
    (role as string) === "DIRECTOR";

  if (!isAuthorized) {
    redirect("/dashboard");
  }

  let registeredStudents: RegisteredUser[] = [];
  let paidEnrollments: PaidEnrollment[] = [];

  // 2. Data Fetching using Prisma
  try {
    const studentsData = await prisma.user.findMany({
      where: {
        role: {
          in: [Role.STUDENT, Role.LEARNER],
        },
      },
      include: {
        enrollments: {
          include: {
            course: {
              select: {
                code: true,
                title: true,
                price: true,
              },
            },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    if (studentsData && studentsData.length > 0) {
      registeredStudents = studentsData.map((s) => ({
        id: s.id,
        name: s.name,
        email: s.email,
        whatsappNumber: s.whatsappNumber ?? null,
        role: s.role,
        isEmailVerified: s.isEmailVerified,
        createdAt: s.createdAt.toISOString(),
        enrollments: s.enrollments.map((e) => ({
          id: e.id,
          courseId: e.courseId,
          status: e.status,
          course: e.course
            ? {
                code: e.course.code,
                title: e.course.title,
                price: e.course.price,
              }
            : undefined,
        })),
      }));
    }

    const enrollmentsData = await prisma.enrollment.findMany({
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            whatsappNumber: true,
          },
        },
        course: {
          select: {
            id: true,
            code: true,
            title: true,
            price: true,
          },
        },
      },
      orderBy: { enrolledAt: "desc" },
    });

    if (enrollmentsData && enrollmentsData.length > 0) {
      paidEnrollments = enrollmentsData.map((e) => ({
        id: e.id,
        userId: e.userId,
        courseId: e.courseId,
        status: e.status,
        progressPercent: e.progressPercent,
        enrolledAt: e.enrolledAt.toISOString(),
        user: e.user
          ? {
              id: e.user.id,
              name: e.user.name,
              email: e.user.email,
              whatsappNumber: e.user.whatsappNumber ?? null,
            }
          : undefined,
        course: e.course
          ? {
              id: e.course.id,
              code: e.course.code,
              title: e.course.title,
              price: e.course.price,
            }
          : undefined,
      }));
    }
  } catch (error) {
    console.warn("Prisma query in /admin/students failed or DB unreachable:", error);
  }

  return (
    <StudentsManagementClient
      initialStudents={registeredStudents}
      initialEnrollments={paidEnrollments}
      basePath="/program-admin"
      sessionUser={{
        name: session.user.name,
        email: session.user.email,
        role: session.user.role,
      }}
    />
  );
}
