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
import type { ReportStatusHistoryItem, WasteReport } from "@/lib/types";
import { AppShell } from "@/components/AppShell";
import { PriorityBadge } from "@/components/PriorityBadge";
import { StatusBadge } from "@/components/StatusBadge";

export default async function ReportDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ submitted?: string }>;
}) {
  const { id } = await params;
  const query = await searchParams;
  const { isConfigured, userId, profile } = await getCurrentUserProfile();

  if (isConfigured && !userId) {
    redirect(`/login?redirect=/reports/${id}`);
  }

  if (!isConfigured) {
    redirect("/dashboard");
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    redirect("/dashboard");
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

  const [{ data: signedData }, { data: evidenceSigned }, { data: historyData }] =
    await Promise.all([
      supabase.storage
        .from("report-images")
        .createSignedUrl(report.image_path, 3600),
      report.completion_image_path
        ? supabase.storage
            .from("report-images")
            .createSignedUrl(report.completion_image_path, 3600)
        : Promise.resolve({ data: null }),
      supabase
        .from("report_status_history")
        .select("*")
        .eq("report_id", report.id)
        .order("created_at", { ascending: false }),
    ]);

  const history = (historyData as ReportStatusHistoryItem[]) ?? [];

  return (
    <AppShell profile={profile} isConfigured={isConfigured}>
      <div className="max-w-4xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
          <div>
            <p className="font-mono text-xs text-muted">
              REPORT #{formatShortId(report.id)}
            </p>
            <h1 className="mt-1 font-serif text-3xl font-semibold text-ink">
              {report.title}
            </h1>
          </div>
          <div className="flex items-center gap-3">
            <PriorityBadge
              priority={report.priority}
              escalationLevel={report.escalation_level}
            />
            <StatusBadge status={report.status} />
            <Link
              href="/dashboard"
              className="inline-flex min-h-[44px] items-center rounded border border-border bg-surface px-4 text-sm font-medium text-ink hover:bg-page"
            >
              Back to Dashboard
            </Link>
          </div>
        </div>

        {(report.escalation_level ?? 1) > 1 && (
          <div
            role="status"
            className="rounded border border-warning/40 bg-warning/5 p-4 text-sm text-ink"
          >
            <strong>Automatically Escalated ({report.escalation_level}x):</strong>{" "}
            An earlier report at this location or by your account remained
            unresolved, so this report has been raised to{" "}
            <strong className="uppercase">{report.priority ?? "elevated"}</strong>{" "}
            priority for faster review and assignment.
            {report.escalated_from_report_id && (
              <>
                {" "}
                <Link
                  href={`/reports/${report.escalated_from_report_id}`}
                  className="font-medium text-accent underline"
                >
                  View earlier report
                </Link>
              </>
            )}
          </div>
        )}

        {query.submitted === "1" && (
          <div
            role="status"
            className="rounded border border-success/40 bg-success/5 p-4 text-sm text-success"
          >
            Report submitted successfully and recorded with status Pending.
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-7">
            <div className="overflow-hidden rounded border border-border bg-surface p-3">
              {signedData?.signedUrl ? (
                <img
                  src={signedData.signedUrl}
                  alt={report.title}
                  className="max-h-96 w-full rounded object-contain bg-page"
                />
              ) : (
                <div className="flex h-64 items-center justify-center rounded bg-page text-sm text-muted">
                  Photograph unavailable
                </div>
              )}
            </div>

            <div className="rounded border border-border bg-surface p-5">
              <h2 className="font-serif text-lg font-semibold text-ink">
                Description
              </h2>
              <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-ink">
                {report.description}
              </p>
            </div>

            {(evidenceSigned?.signedUrl || report.completion_note) && (
              <div className="rounded border border-border bg-surface p-5">
                <h2 className="font-serif text-lg font-semibold text-ink">
                  Completion Evidence
                </h2>
                {evidenceSigned?.signedUrl && (
                  <img
                    src={evidenceSigned.signedUrl}
                    alt="Completion evidence"
                    className="mt-3 max-h-72 w-full rounded bg-page object-contain"
                  />
                )}
                {report.completion_note && (
                  <p className="mt-3 text-sm text-ink">
                    {report.completion_note}
                  </p>
                )}
              </div>
            )}
          </div>

          <div className="space-y-4 lg:col-span-5">
            <div className="rounded border border-border bg-surface p-5">
              <h2 className="font-serif text-lg font-semibold text-ink">
                Report Metadata
              </h2>
              <dl className="mt-3 space-y-3 text-sm">
                <div>
                  <dt className="text-xs text-muted">Category</dt>
                  <dd className="font-medium text-ink">
                    {getCategoryLabel(report.category)}
                  </dd>
                </div>
                {report.ai_suggested_category && (
                  <div>
                    <dt className="text-xs text-muted">AI Suggestion</dt>
                    <dd className="text-ink">
                      {getCategoryLabel(report.ai_suggested_category)} (
                      {report.category_source === "ai_accepted"
                        ? "accepted"
                        : "corrected by reporter"}
                      )
                    </dd>
                  </div>
                )}
                <div>
                  <dt className="text-xs text-muted">Location</dt>
                  <dd className="text-ink">{report.location_description}</dd>
                  <dd className="mt-0.5 font-mono text-xs text-muted">
                    {report.latitude.toFixed(6)}, {report.longitude.toFixed(6)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-muted">Submitted</dt>
                  <dd className="text-ink">
                    {formatDateTime(report.created_at)}
                  </dd>
                </div>
                {report.admin_note && (
                  <div>
                    <dt className="text-xs text-muted">Administrator Note</dt>
                    <dd className="mt-1 rounded border border-border bg-page p-2.5 text-ink">
                      {report.admin_note}
                    </dd>
                  </div>
                )}
              </dl>
            </div>

            <div className="rounded border border-border bg-surface p-5">
              <h2 className="font-serif text-lg font-semibold text-ink">
                Status History
              </h2>
              {history.length === 0 ? (
                <p className="mt-2 text-xs text-muted">
                  No administrative status transitions recorded yet. Current
                  status is Pending.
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
