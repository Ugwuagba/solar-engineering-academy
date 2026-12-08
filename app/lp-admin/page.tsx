import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { Role } from "@prisma/client";
import {
  LandingPageContent,
  LandingPageMediaConfig,
  SerializedLandingPage,
} from "@/lib/landing-page-types";
import { resolveSafeReturnUrl } from "@/lib/navigation";
import LPAdminDashboardClient from "./LPAdminDashboardClient";

export const metadata = {
  title: "Landing Page Studio | Subway Schools",
  description: "Campaign landing page CMS, URL slug manager, and page duplicator.",
};

interface LPAdminDashboardPageProps {
  searchParams?: Promise<{ from?: string | string[] }>;
}

export default async function LPAdminDashboardPage({
  searchParams,
}: LPAdminDashboardPageProps) {
  const session = await getServerSession(authOptions);
  if (session?.user?.isSuspended) {
    redirect("/login?error=AccountSuspended");
  }

  const role = session?.user?.role;

  const isAuthorized =
    role === Role.LP_EDITOR ||
    role === "LP_EDITOR" ||
    role === Role.PROGRAM_ADMIN ||
    role === "PROGRAM_ADMIN" ||
    role === Role.SUPER_ADMIN ||
    role === "SUPER_ADMIN" ||
    role === Role.ADMIN ||
    role === "ADMIN";

  if (!isAuthorized || !session?.user) {
    redirect("/lp-admin/login");
  }

  const pages = await prisma.landingPage.findMany({
    orderBy: [{ createdAt: "desc" }],
  });

  const serializedPages: SerializedLandingPage[] = pages.map((p) => ({
    id: p.id,
    slug: p.slug,
    title: p.title,
    isPublished: p.isPublished,
    showPlaceholders: p.showPlaceholders,
    whatsappUrl: p.whatsappUrl,
    metaPixelId: p.metaPixelId,
    content: (p.content as unknown as LandingPageContent) || {},
    media: (p.media as unknown as LandingPageMediaConfig) || {},
    createdAt: p.createdAt.toISOString(),
    updatedAt: p.updatedAt.toISOString(),
  }));

  const resolvedSearchParams = searchParams ? await searchParams : {};
  const rawFrom =
    typeof resolvedSearchParams.from === "string"
      ? resolvedSearchParams.from
      : null;

  const backLink = resolveSafeReturnUrl(
    (session.user.role as string) || "LP_EDITOR",
    rawFrom,
    "lp-admin"
  );

  // Preserve validated origin param for nested edit links (never store an external/forbidden from)
  const safeFromParam =
    backLink && !backLink.href.startsWith("/lp-admin/login")
      ? backLink.href
      : null;

  const user = {
    name: session.user.name || "Landing Page Editor",
    email: session.user.email || "",
    role: (session.user.role as string) || "LP_EDITOR",
  };

  return (
    <LPAdminDashboardClient
      initialPages={serializedPages}
      user={user}
      backLink={backLink}
      fromParam={safeFromParam}
    />
  );
}

