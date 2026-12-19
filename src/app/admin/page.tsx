import { redirect } from "next/navigation";
import { getCurrentUserProfile } from "@/lib/supabase/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { Profile, WasteReport } from "@/lib/types";
import { AppShell } from "@/components/AppShell";
import { AdminDashboardClient } from "@/components/AdminDashboardClient";
import { AdminSolverTable } from "@/components/AdminSolverTable";
import { SetupNotice } from "@/components/SetupNotice";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const { isConfigured, userId, profile } = await getCurrentUserProfile();

  if (isConfigured && !userId) {
    redirect("/login?redirect=/admin");
  }

  if (isConfigured && profile && profile.account_status !== "approved") {
    redirect("/pending-approval");
  }

  if (isConfigured && profile?.role !== "admin") {
    redirect("/unauthorized");
  }

  let reports: WasteReport[] = [];
  let solvers: Profile[] = [];

  if (isConfigured) {
    const supabase = await createServerSupabaseClient();
    if (supabase) {
      const [{ data: reportRows }, { data: solverRows }] = await Promise.all([
        supabase
          .from("reports")
          .select("*")
          .order("created_at", { ascending: false }),
        supabase
          .from("profiles")
          .select("id, full_name, email, role, account_status, created_at")
          .eq("role", "problem_solver")
          .order("created_at", { ascending: false }),
      ]);
      reports = (reportRows as WasteReport[]) ?? [];
      solvers = (solverRows as Profile[]) ?? [];
    }
  }

  return (
    <AppShell profile={profile} isConfigured={isConfigured}>
      <div className="space-y-8">
        <header className="border-b border-border pb-4">
          <p className="font-mono text-xs uppercase tracking-wider text-muted">
            Administrator Console
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold text-ink">
            Report Review &amp; Monitoring
          </h1>
          <p className="mt-1 text-sm text-muted">
            Review citizen-submitted reports, manage Problem Solver accounts,
            and monitor reporting locations in Pokhara.
          </p>
        </header>

        {!isConfigured && <SetupNotice />}

        <AdminSolverTable solvers={solvers} />

        <AdminDashboardClient reports={reports} />
      </div>
    </AppShell>
  );
}
