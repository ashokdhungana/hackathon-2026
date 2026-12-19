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

export const dynamic = "force-dynamic";

export default async function SolverDashboardPage() {
  const { isConfigured, userId, profile } = await getCurrentUserProfile();

  if (isConfigured && !userId) {
    redirect("/login?redirect=/solver");
  }

  if (isConfigured && profile && profile.account_status !== "approved") {
    redirect("/pending-approval");
  }

  if (isConfigured && profile?.role !== "problem_solver") {
    redirect("/unauthorized");
  }

  let assignedReports: WasteReport[] = [];
  let completedReports: WasteReport[] = [];

  if (isConfigured && userId) {
    const supabase = await createServerSupabaseClient();
    if (supabase) {
      const { data } = await supabase
        .from("reports")
        .select("*")
        .eq("assigned_solver_id", userId)
        .order("updated_at", { ascending: false });

      const all = (data as WasteReport[]) ?? [];
      assignedReports = all
        .filter((r) => r.status === "assigned")
        .sort((a, b) => (b.escalation_level ?? 1) - (a.escalation_level ?? 1));
      completedReports = all.filter((r) => r.status === "resolved");
    }
  }

  return (
    <AppShell profile={profile} isConfigured={isConfigured}>
      <div className="space-y-8">
        <header className="border-b border-border pb-4">
          <p className="font-mono text-xs uppercase tracking-wider text-muted">
            Problem Solver Workspace
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold text-ink">
            Welcome{profile ? `, ${profile.full_name}` : ""}
          </h1>
          <p className="mt-1 text-sm text-muted">
            View waste reports assigned to you, update work progress, and submit
            completion evidence.
          </p>
        </header>

        {!isConfigured && <SetupNotice />}

        <section
          aria-label="Solver summary"
          className="grid gap-4 sm:grid-cols-2"
        >
          <div className="rounded border border-border bg-surface p-5">
            <p className="text-xs font-medium uppercase tracking-wider text-muted">
              Active Assigned Reports
            </p>
            <p className="mt-2 font-serif text-3xl font-semibold text-accent">
              {assignedReports.length}
            </p>
          </div>
          <div className="rounded border border-border bg-surface p-5">
            <p className="text-xs font-medium uppercase tracking-wider text-muted">
              Completed Previous Work
            </p>
            <p className="mt-2 font-serif text-3xl font-semibold text-success">
              {completedReports.length}
            </p>
          </div>
        </section>

        <section aria-labelledby="assigned-heading" className="space-y-3">
          <h2 id="assigned-heading" className="font-serif text-xl font-semibold text-ink">
            Assigned Problems ({assignedReports.length})
          </h2>
          {assignedReports.length === 0 ? (
            <div className="rounded border border-border bg-surface p-6 text-sm text-muted">
              No active waste reports are currently assigned to your account.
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
                    <th className="px-4 py-3 font-medium">Priority</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                    <th className="px-4 py-3 font-medium">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {assignedReports.map((report) => (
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
                          href={`/solver/reports/${report.id}`}
                          className="font-medium text-accent underline hover:text-accent-hover"
                        >
                          Update Progress
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section aria-labelledby="previous-heading" className="space-y-3">
          <h2 id="previous-heading" className="font-serif text-xl font-semibold text-ink">
            Previous Completed Work ({completedReports.length})
          </h2>
          {completedReports.length === 0 ? (
            <div className="rounded border border-border bg-surface p-6 text-sm text-muted">
              No completed reports recorded yet.
            </div>
          ) : (
            <div className="overflow-x-auto rounded border border-border bg-surface">
              <table className="w-full min-w-[640px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-border bg-page text-xs uppercase tracking-wider text-muted">
                    <th className="px-4 py-3 font-medium">ID</th>
                    <th className="px-4 py-3 font-medium">Title</th>
                    <th className="px-4 py-3 font-medium">Location</th>
                    <th className="px-4 py-3 font-medium">Completed</th>
                    <th className="px-4 py-3 font-medium">View</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {completedReports.map((report) => (
                    <tr key={report.id} className="hover:bg-page/50">
                      <td className="px-4 py-3 font-mono text-xs text-muted">
                        #{formatShortId(report.id)}
                      </td>
                      <td className="px-4 py-3 font-medium text-ink">
                        {report.title}
                      </td>
                      <td className="px-4 py-3 text-muted">
                        {report.location_description}
                      </td>
                      <td className="px-4 py-3 text-muted">
                        {report.completed_at
                          ? formatDate(report.completed_at)
                          : formatDate(report.updated_at)}
                      </td>
                      <td className="px-4 py-3">
                        <Link
                          href={`/solver/reports/${report.id}`}
                          className="font-medium text-accent underline hover:text-accent-hover"
                        >
                          Details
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
