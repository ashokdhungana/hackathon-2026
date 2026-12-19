import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getCurrentUserProfile } from "@/lib/supabase/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import {
  formatDateTime,
  formatShortId,
  getCategoryLabel,
  getStatusLabel,
} from "@/lib/format";
import type { Profile, ReportStatusHistoryItem, WasteReport } from "@/lib/types";
import { AppShell } from "@/components/AppShell";
import { AdminAssignForm } from "@/components/AdminAssignForm";
import { AdminStatusForm } from "@/components/AdminStatusForm";
import { StatusBadge } from "@/components/StatusBadge";

export const dynamic = "force-dynamic";

export default async function AdminReportDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { isConfigured, userId, profile } = await getCurrentUserProfile();

  if (isConfigured && !userId) {
    redirect(`/login?redirect=/admin/reports/${id}`);
  }

  if (isConfigured && profile && profile.account_status !== "approved") {
    redirect("/pending-approval");
  }

  if (isConfigured && profile?.role !== "admin") {
    redirect("/unauthorized");
  }

  if (!isConfigured) {
    redirect("/admin");
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    redirect("/admin");
  }

  const { data: reportData, error } = await supabase
    .from("reports")
    .select("*")
    .eq("id", id)
    .single();

  if (error || !reportData) {
    notFound();
  }

  const report = reportData as WasteReport;

  const { data: reporterData } = await supabase
    .from("profiles")
    .select("full_name, email")
    .eq("id", report.user_id)
    .single();

  const reporter = reporterData as Pick<Profile, "full_name" | "email"> | null;

  const { data: signedData } = await supabase.storage
    .from("report-images")
    .createSignedUrl(report.image_path, 3600);

  const { data: historyData } = await supabase
    .from("report_status_history")
    .select("*")
    .eq("report_id", report.id)
    .order("created_at", { ascending: false });

  const history = (historyData as ReportStatusHistoryItem[]) ?? [];

  const { data: solverRows } = await supabase
    .from("profiles")
    .select("id, full_name, email, role, account_status, created_at")
    .eq("role", "problem_solver")
    .eq("account_status", "approved")
    .order("full_name", { ascending: true });

  const approvedSolvers = (solverRows as Profile[]) ?? [];

  return (
    <AppShell profile={profile} isConfigured={isConfigured}>
      <div className="max-w-5xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
          <div>
            <p className="font-mono text-xs text-muted">
              ADMIN REVIEW · #{formatShortId(report.id)}
            </p>
            <h1 className="mt-1 font-serif text-3xl font-semibold text-ink">
              {report.title}
            </h1>
          </div>
          <div className="flex items-center gap-3">
            <StatusBadge status={report.status} />
            <Link
              href="/admin"
              className="inline-flex min-h-[44px] items-center rounded border border-border bg-surface px-4 text-sm font-medium text-ink hover:bg-page"
            >
              Back to Admin
            </Link>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-7">
            <div className="overflow-hidden rounded border border-border bg-surface p-3">
              {signedData?.signedUrl ? (
                <img
                  src={signedData.signedUrl}
                  alt={report.title}
                  className="max-h-96 w-full rounded bg-page object-contain"
                />
              ) : (
                <div className="flex h-64 items-center justify-center rounded bg-page text-sm text-muted">
                  Photograph unavailable
                </div>
              )}
            </div>

            <div className="rounded border border-border bg-surface p-5">
              <h2 className="font-serif text-lg font-semibold text-ink">
                Report Details
              </h2>
              <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-ink">
                {report.description}
              </p>
              <dl className="mt-4 grid gap-3 border-t border-border pt-4 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-xs text-muted">Reporter</dt>
                  <dd className="text-ink">
                    {reporter?.full_name ?? "Unknown"} (
                    {reporter?.email ?? report.user_id})
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-muted">Category</dt>
                  <dd className="text-ink">
                    {getCategoryLabel(report.category)} (
                    {report.category_source})
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-muted">Location</dt>
                  <dd className="text-ink">{report.location_description}</dd>
                  <dd className="font-mono text-xs text-muted">
                    {report.latitude.toFixed(6)}, {report.longitude.toFixed(6)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-muted">Submitted</dt>
                  <dd className="text-ink">
                    {formatDateTime(report.created_at)}
                  </dd>
                </div>
              </dl>
            </div>
          </div>

          <div className="space-y-4 lg:col-span-5">
            <AdminAssignForm
              reportId={report.id}
              currentStatus={report.status}
              currentSolverId={report.assigned_solver_id}
              solvers={approvedSolvers}
            />

            <AdminStatusForm
              reportId={report.id}
              currentStatus={report.status}
              initialNote={report.admin_note}
            />

            <div className="rounded border border-border bg-surface p-5">
              <h2 className="font-serif text-lg font-semibold text-ink">
                Status History
              </h2>
              {history.length === 0 ? (
                <p className="mt-2 text-xs text-muted">
                  No status transitions yet.
                </p>
              ) : (
                <ul className="mt-3 space-y-3 text-xs">
                  {history.map((item) => (
                    <li
                      key={item.id}
                      className="border-l-2 border-accent pl-3"
                    >
                      <p className="font-medium text-ink">
                        {getStatusLabel(item.previous_status)} →{" "}
                        {getStatusLabel(item.new_status)}
                      </p>
                      {item.note && (
                        <p className="mt-0.5 text-muted">{item.note}</p>
                      )}
                      <p className="mt-0.5 font-mono text-[11px] text-muted">
                        {formatDateTime(item.created_at)}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
