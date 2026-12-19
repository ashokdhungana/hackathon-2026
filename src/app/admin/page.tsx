import { redirect } from "next/navigation";
import { getCurrentUserProfile } from "@/lib/supabase/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { WasteReport } from "@/lib/types";
import { AppShell } from "@/components/AppShell";
import { AdminDashboardClient } from "@/components/AdminDashboardClient";
import { SetupNotice } from "@/components/SetupNotice";

export default async function AdminPage() {
  const { isConfigured, userId, profile } = await getCurrentUserProfile();

  if (isConfigured && !userId) {
    redirect("/login?redirect=/admin");
  }

  if (isConfigured && profile?.role !== "admin") {
    redirect("/dashboard");
  }

  let reports: WasteReport[] = [];

  if (isConfigured) {
    const supabase = await createServerSupabaseClient();
    if (supabase) {
      const { data } = await supabase
        .from("reports")
        .select("*")
        .order("created_at", { ascending: false });
      reports = (data as WasteReport[]) ?? [];
    }
  }

  return (
    <AppShell profile={profile} isConfigured={isConfigured}>
      <div className="space-y-6">
        <header className="border-b border-border pb-4">
          <p className="font-mono text-xs uppercase tracking-wider text-muted">
            Administrator Console
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold text-ink">
            Report Review &amp; Monitoring
          </h1>
          <p className="mt-1 text-sm text-muted">
            Review citizen-submitted reports, update statuses, and monitor
            reporting locations in Pokhara.
          </p>
        </header>

        {!isConfigured && <SetupNotice />}

        <AdminDashboardClient reports={reports} />
      </div>
    </AppShell>
  );
}
