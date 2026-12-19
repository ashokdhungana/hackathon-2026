import { redirect } from "next/navigation";
import { getCurrentUserProfile } from "@/lib/supabase/auth";
import { AppShell } from "@/components/AppShell";
import { ReportForm } from "@/components/ReportForm";
import { SetupNotice } from "@/components/SetupNotice";

export default async function ReportPage() {
  const { isConfigured, userId, profile } = await getCurrentUserProfile();

  if (isConfigured && !userId) {
    redirect("/login?redirect=/report");
  }

  return (
    <AppShell profile={profile} isConfigured={isConfigured}>
      <div className="max-w-4xl space-y-6">
        <header className="border-b border-border pb-4">
          <h1 className="font-serif text-3xl font-semibold text-ink">
            Submit Waste Report
          </h1>
          <p className="mt-1 text-sm text-muted">
            Report unmanaged waste within Pokhara Metropolitan City with a
            photograph and confirmed location.
          </p>
        </header>

        {!isConfigured && <SetupNotice />}

        <ReportForm
          userId={userId ?? "unconfigured"}
          isConfigured={isConfigured}
        />
      </div>
    </AppShell>
  );
}
