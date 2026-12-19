import { redirect } from "next/navigation";
import { getCurrentUserProfile } from "@/lib/supabase/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { WasteReport } from "@/lib/types";
import { AppShell } from "@/components/AppShell";
import { DynamicMap } from "@/components/DynamicMap";
import { SetupNotice } from "@/components/SetupNotice";

export default async function MapPage() {
  const { isConfigured, userId, profile } = await getCurrentUserProfile();

  if (isConfigured && !userId) {
    redirect("/login?redirect=/map");
  }

  let reports: WasteReport[] = [];

  if (isConfigured && userId) {
    const supabase = await createServerSupabaseClient();
    if (supabase) {
      // RLS automatically scopes citizens to own reports and admins to all reports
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
          <h1 className="font-serif text-3xl font-semibold text-ink">
            Pokhara Waste Reports Map
          </h1>
          <p className="mt-1 text-sm text-muted">
            {profile?.role === "admin"
              ? "Showing all submitted report locations within Pokhara Metropolitan City."
              : "Showing your submitted waste report locations within Pokhara Metropolitan City."}
          </p>
        </header>

        {!isConfigured && <SetupNotice />}

        <div className="rounded border border-border bg-surface p-4">
          <DynamicMap
            mode="view"
            reports={reports}
            heightClassName="h-[520px]"
            detailBasePath={profile?.role === "admin" ? "/admin/reports" : "/reports"}
          />
        </div>
      </div>
    </AppShell>
  );
}
