import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUserProfile } from "@/lib/supabase/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { formatDate, formatShortId, getCategoryLabel } from "@/lib/format";
import type { WasteReport } from "@/lib/types";
import { AppShell } from "@/components/AppShell";
import { PriorityBadge } from "@/components/PriorityBadge";
import { SetupNotice } from "@/components/SetupNotice";
import { StatusBadge } from "@/components/StatusBadge";

export default async function DashboardPage() {
  const { isConfigured, userId, profile } = await getCurrentUserProfile();

  if (isConfigured && !userId) {
    redirect("/login?redirect=/dashboard");
  }

  let reports: WasteReport[] = [];
  let loadError: string | null = null;

  if (isConfigured && userId) {
    const supabase = await createServerSupabaseClient();
    if (supabase) {
      const { data, error } = await supabase
        .from("reports")
        .select("*")
        .eq("user_id", userId)
        .order("created_at", { ascending: false });

      if (error) {
        loadError = error.message;
      } else {
        reports = (data as WasteReport[]) ?? [];
      }
    }
  }

  const totalCount = reports.length;
  const pendingCount = reports.filter((r) => r.status === "pending").length;
  const resolvedCount = reports.filter((r) => r.status === "resolved").length;

  return (
    <AppShell profile={profile} isConfigured={isConfigured}>
      <div className="space-y-8">
        <header className="flex flex-col gap-4 border-b border-border pb-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="font-serif text-3xl font-semibold text-ink">
              Welcome{profile ? `, ${profile.full_name}` : ""}
            </h1>
            <p className="mt-1 text-sm text-muted">
              Track your submitted waste reports across Pokhara Metropolitan City.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/map"
              className="inline-flex min-h-[44px] items-center rounded border border-border bg-surface px-4 text-sm font-medium text-ink hover:bg-page"
            >
              Pokhara Map
            </Link>
            <Link
              href="/report"
              className="inline-flex min-h-[44px] items-center rounded bg-accent px-4 text-sm font-medium text-white hover:bg-accent-hover"
            >
              New Report
            </Link>
          </div>
        </header>

        {!isConfigured && <SetupNotice />}

        {loadError && (
          <div
            role="alert"
            className="rounded border border-error/40 bg-error/5 p-4 text-sm text-error"
          >
            Could not load reports: {loadError}
          </div>
        )}

        {/* Summary Metrics */}
        <section
          aria-label="Report summary"
          className="grid gap-4 sm:grid-cols-3"
        >
          <div className="rounded border border-border bg-surface p-5">
            <p className="text-xs font-medium uppercase tracking-wider text-muted">
              Total Submitted
            </p>
            <p className="mt-2 font-serif text-3xl font-semibold text-ink">
              {totalCount}
            </p>
          </div>
          <div className="rounded border border-border bg-surface p-5">
            <p className="text-xs font-medium uppercase tracking-wider text-muted">
              Pending Review
            </p>
            <p className="mt-2 font-serif text-3xl font-semibold text-warning">
              {pendingCount}
            </p>
          </div>
          <div className="rounded border border-border bg-surface p-5">
            <p className="text-xs font-medium uppercase tracking-wider text-muted">
              Marked Resolved
            </p>
            <p className="mt-2 font-serif text-3xl font-semibold text-success">
              {resolvedCount}
            </p>
          </div>
        </section>

        {/* Report History */}
        <section aria-labelledby="history-heading" className="space-y-4">
          <h2 id="history-heading" className="font-serif text-xl font-semibold text-ink">
            Report History
          </h2>

          {reports.length === 0 ? (
            <div className="rounded border border-border bg-surface p-8 text-center">
              <p className="text-sm font-medium text-ink">
                No waste reports submitted yet
              </p>
              <p className="mt-1 text-sm text-muted">
                Submit your first report with a photograph and Pokhara location.
              </p>
              <Link
                href="/report"
                className="mt-4 inline-flex min-h-[44px] items-center rounded bg-accent px-5 text-sm font-medium text-white hover:bg-accent-hover"
              >
                Submit a Report
              </Link>
            </div>
          ) : (
            <div className="overflow-x-auto rounded border border-border bg-surface">
              <table className="w-full min-w-[640px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-border bg-page text-xs uppercase tracking-wider text-muted">
                    <th className="px-4 py-3 font-medium">ID</th>
                    <th className="px-4 py-3 font-medium">Title</th>
                    <th className="px-4 py-3 font-medium">Category</th>
                    <th className="px-4 py-3 font-medium">Location</th>
                    <th className="px-4 py-3 font-medium">Submitted</th>
                    <th className="px-4 py-3 font-medium">Priority</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                    <th className="px-4 py-3 font-medium">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {reports.map((report) => (
                    <tr key={report.id} className="hover:bg-page/50">
                      <td className="px-4 py-3 font-mono text-xs text-muted">
                        #{formatShortId(report.id)}
                      </td>
                      <td className="px-4 py-3 font-medium text-ink">
                        {report.title}
                      </td>
                      <td className="px-4 py-3 text-muted">
                        {getCategoryLabel(report.category)}
                      </td>
                      <td className="px-4 py-3 text-muted">
                        {report.location_description}
                      </td>
                      <td className="px-4 py-3 text-muted">
                        {formatDate(report.created_at)}
                      </td>
                      <td className="px-4 py-3">
                        <PriorityBadge
                          priority={report.priority}
                          escalationLevel={report.escalation_level}
                        />
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={report.status} />
                      </td>
                      <td className="px-4 py-3">
                        <Link
                          href={`/reports/${report.id}`}
                          className="font-medium text-accent underline hover:text-accent-hover"
                        >
                          View
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </AppShell>
  );
}
