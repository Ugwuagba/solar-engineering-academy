import { getRoleRedirectPath } from "./role-redirect";

export type NavigationContext =
  | "lp-admin"
  | "admin"
  | "program-admin"
  | "instructor"
  | "review-queue"
  | "announcements";

export interface SafeReturnLink {
  href: string;
  label: string;
}

const ROLE_ALLOWED_PREFIXES: Record<string, string[]> = {
  SUPER_ADMIN: [
    "/super-admin/users",
    "/admin",
    "/program-admin",
    "/instructor",
    "/lp-admin",
    "/classroom",
  ],
  PROGRAM_ADMIN: ["/program-admin", "/admin", "/lp-admin"],
  ADMIN: ["/admin", "/lp-admin"],
  LP_EDITOR: ["/lp-admin"],
  INSTRUCTOR: ["/instructor", "/classroom"],
  STUDENT: ["/classroom", "/courses"],
  LEARNER: ["/classroom", "/courses"],
};

function matchesPrefix(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

function sanitizeInternalPath(raw?: string | null): string | null {
  if (!raw || typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed.startsWith("/")) return null;
  if (trimmed.startsWith("//") || trimmed.startsWith("/\\")) return null;
  if (trimmed.includes("://") || /[\r\n\0]/.test(trimmed)) return null;
  return trimmed;
}

function resolveLabelForPath(pathname: string): string {
  if (matchesPrefix(pathname, "/super-admin")) return "Back to Super Admin";
  if (matchesPrefix(pathname, "/program-admin/review-queue")) {
    return "Back to Review Queue";
  }
  if (matchesPrefix(pathname, "/program-admin")) return "Back to Program Admin";
  if (matchesPrefix(pathname, "/admin")) return "Back to Admin Studio";
  if (matchesPrefix(pathname, "/lp-admin/login")) return "Back to LP Login";
  if (matchesPrefix(pathname, "/lp-admin")) return "Back to LP Studio";
  if (matchesPrefix(pathname, "/instructor")) return "Back to Instructor Studio";
  if (matchesPrefix(pathname, "/classroom")) return "Back to Classroom";
  if (matchesPrefix(pathname, "/courses")) return "Back to Courses";
  if (matchesPrefix(pathname, "/announcements")) return "Back to Announcements";
  return "Back";
}

function isSelfContextPath(
  pathname: string,
  context?: NavigationContext
): boolean {
  if (!context) return false;
  if (context === "lp-admin") {
    return pathname === "/lp-admin" || pathname === "/lp-admin/";
  }
  if (context === "admin") {
    return pathname === "/admin" || pathname === "/admin/";
  }
  if (context === "program-admin") {
    return pathname === "/program-admin" || pathname === "/program-admin/";
  }
  if (context === "instructor") {
    return pathname === "/instructor" || pathname === "/instructor/";
  }
  if (context === "review-queue") {
    return matchesPrefix(pathname, "/program-admin/review-queue");
  }
  if (context === "announcements") {
    return matchesPrefix(pathname, "/announcements");
  }
  return false;
}

/**
 * Appends or replaces the `from` query parameter on an internal URL while preserving
 * existing query parameters and fragments.
 */
export function withFromParam(
  targetPath: string,
  fromPath?: string | null
): string {
  const safeFrom = sanitizeInternalPath(fromPath);
  if (!safeFrom) return targetPath;

  const [pathAndQuery, hash] = targetPath.split("#");
  const [pathname, existingQuery = ""] = pathAndQuery.split("?");
  const params = new URLSearchParams(existingQuery);
  params.set("from", safeFrom);
  const queryString = params.toString();
  const rebuilt = queryString ? `${pathname}?${queryString}` : pathname;
  return hash !== undefined ? `${rebuilt}#${hash}` : rebuilt;
}

/**
 * Resolves an origin-aware AND strictly role-bounded Back button destination.
 * Rejects external/protocol-relative URLs and paths outside the user's RBAC allowlist.
 */
export function resolveSafeReturnUrl(
  role: string | null | undefined,
  fromParam?: string | null,
  context?: NavigationContext
): SafeReturnLink | null {
  const normalizedRole = (role || "").toUpperCase();
  const allowedPrefixes = ROLE_ALLOWED_PREFIXES[normalizedRole] ?? [];
  const sanitizedFrom = sanitizeInternalPath(fromParam);

  if (sanitizedFrom) {
    const pathname = sanitizedFrom.split("?")[0].split("#")[0];
    const isAllowed = allowedPrefixes.some((prefix) =>
      matchesPrefix(pathname, prefix)
    );

    if (isAllowed && !isSelfContextPath(pathname, context)) {
      const safeHref = matchesPrefix(pathname, "/lp-admin/login")
        ? "/lp-admin/login?return=1"
        : sanitizedFrom;
      return {
        href: safeHref,
        label: resolveLabelForPath(pathname),
      };
    }
  }

  if (context === "lp-admin") {
    return {
      href: "/lp-admin/login?return=1",
      label: "Back to LP Login",
    };
  }

  if (context === "admin" || context === "program-admin") {
    if (normalizedRole === "SUPER_ADMIN") {
      return {
        href: "/super-admin/users",
        label: "Back to Super Admin",
      };
    }
    return null;
  }

  if (context === "instructor") {
    return null;
  }

  if (context === "review-queue") {
    if (normalizedRole === "ADMIN") {
      return {
        href: "/admin",
        label: "Back to Admin Studio",
      };
    }
    return {
      href: "/program-admin",
      label: "Return to Studio Overview",
    };
  }

  if (context === "announcements") {
    if (normalizedRole === "STUDENT" || normalizedRole === "LEARNER") {
      return {
        href: "/classroom",
        label: "Back to Classroom",
      };
    }
    const homePortal = getRoleRedirectPath(normalizedRole);
    const safePortal = homePortal === "/dashboard" ? "/classroom" : homePortal;
    return {
      href: safePortal,
      label: resolveLabelForPath(safePortal),
    };
  }

  return null;
}
