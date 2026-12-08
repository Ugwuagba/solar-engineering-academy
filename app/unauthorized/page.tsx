import Link from "next/link";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { getRoleRedirectPath } from "@/lib/role-redirect";
import { ShieldAlert, ArrowLeft, Home } from "lucide-react";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Access Restricted | Subway Schools",
  description: "You do not have the required permissions to view this resource.",
};

export default async function UnauthorizedPage() {
  const session = await getServerSession(authOptions);
  const role = (session?.user?.role as string | undefined)?.toUpperCase();

  let primaryHref = "/login";
  let primaryLabel = "Sign In";

  if (session?.user && role) {
    if (role === "STUDENT" || role === "LEARNER") {
      primaryHref = "/classroom";
      primaryLabel = "Go to My Classroom";
    } else {
      primaryHref = getRoleRedirectPath(role);
      primaryLabel = "Go to My Portal";
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white border border-slate-200 rounded-2xl p-8 text-center shadow-lg">
        <div className="w-16 h-16 rounded-full bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center mx-auto mb-6">
          <ShieldAlert className="w-8 h-8" />
        </div>

        <h1 className="text-2xl font-bold tracking-tight text-slate-900 mb-2">
          Access Restricted
        </h1>
        <p className="text-slate-600 text-sm leading-relaxed mb-8">
          You do not have the necessary administrative or instructor permissions to access this dashboard.
        </p>

        <div className="flex flex-col sm:flex-row gap-3">
          <Link
            href={primaryHref}
            className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#2B82C9] hover:bg-[#1e68a6] text-white font-semibold text-sm transition-all"
          >
            <ArrowLeft className="w-4 h-4" />
            {primaryLabel}
          </Link>
          <Link
            href="/"
            className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium text-sm transition-all border border-slate-300"
          >
            <Home className="w-4 h-4" />
            Home
          </Link>
        </div>
      </div>
    </div>
  );
}
