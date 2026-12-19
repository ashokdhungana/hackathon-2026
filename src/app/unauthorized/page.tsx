import Link from "next/link";
import { getCurrentUserProfile, getDashboardPathForProfile } from "@/lib/supabase/auth";
import { AppShell } from "@/components/AppShell";

export const dynamic = "force-dynamic";

export default async function UnauthorizedPage() {
  const { isConfigured, profile } = await getCurrentUserProfile();
  const homePath = profile ? getDashboardPathForProfile(profile) : "/login";

  return (
    <AppShell profile={profile} isConfigured={isConfigured}>
      <div className="mx-auto max-w-xl space-y-5 rounded border border-error/40 bg-surface p-6">
        <p className="font-mono text-xs uppercase tracking-wider text-error">
          403 · Unauthorized Access
        </p>
        <h1 className="font-serif text-2xl font-semibold text-ink">
          You do not have permission to view this page
        </h1>
        <p className="text-sm leading-relaxed text-muted">
          This area is restricted to a different account role. Your current
          role is{" "}
          <span className="font-mono text-ink">
            {profile?.role ?? "guest"}
          </span>
          .
        </p>
        <div className="flex flex-wrap gap-3 pt-2">
          <Link
            href={homePath}
            className="inline-flex min-h-[44px] items-center rounded bg-accent px-4 text-sm font-medium text-white hover:bg-accent-hover"
          >
            Go to Your Dashboard
          </Link>
          <Link
            href="/"
            className="inline-flex min-h-[44px] items-center rounded border border-border bg-surface px-4 text-sm font-medium text-ink hover:bg-page"
          >
            Return Home
          </Link>
        </div>
      </div>
    </AppShell>
  );
}
