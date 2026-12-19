import { redirect } from "next/navigation";
import Link from "next/link";
import { getCurrentUserProfile, getDashboardPathForProfile } from "@/lib/supabase/auth";
import { AppShell } from "@/components/AppShell";

export const dynamic = "force-dynamic";

export default async function PendingApprovalPage() {
  const { isConfigured, userId, profile } = await getCurrentUserProfile();

  if (isConfigured && !userId) {
    redirect("/login");
  }

  if (profile && profile.account_status === "approved") {
    redirect(getDashboardPathForProfile(profile));
  }

  const status = profile?.account_status ?? "pending";

  const copy =
    status === "rejected"
      ? {
          title: "Account Application Rejected",
          body: "Your Problem Solver application was not approved by an administrator.",
        }
      : status === "suspended"
      ? {
          title: "Account Suspended",
          body: "Your account is currently suspended and cannot access protected features. Contact an administrator for assistance.",
        }
      : {
          title: "Approval Pending",
          body: "Your Problem Solver application has been received and is awaiting administrator approval. Once approved, sign in again to access the Problem Solver dashboard.",
        };

  return (
    <AppShell profile={profile} isConfigured={isConfigured}>
      <div className="mx-auto max-w-xl space-y-5 rounded border border-border bg-surface p-6">
        <p className="font-mono text-xs uppercase tracking-wider text-warning">
          Account Status: {status}
        </p>
        <h1 className="font-serif text-2xl font-semibold text-ink">
          {copy.title}
        </h1>
        <p className="text-sm leading-relaxed text-muted">{copy.body}</p>
        <div className="flex flex-wrap gap-3 pt-2">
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
