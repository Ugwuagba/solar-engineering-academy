import React from "react";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { Role } from "@prisma/client";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function ProgramAdminLayout({ children }: { children: React.ReactNode }) {
  const session = await getServerSession(authOptions);

  if (!session?.user?.id) {
    redirect("/login?callbackUrl=/program-admin");
  }

  if (session.user.isSuspended) {
    redirect("/login?error=AccountSuspended");
  }

  const role = session.user.role;
  const isAuthorized =
    role === Role.PROGRAM_ADMIN ||
    role === Role.SUPER_ADMIN ||
    role === Role.ADMIN ||
    role === Role.INSTRUCTOR ||
    (role as string) === "DIRECTOR";

  if (!isAuthorized) {
    redirect("/dashboard");
  }

  return <>{children}</>;
}
