"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { ALLOWED_STATUS_TRANSITIONS } from "@/lib/constants";
import { getStatusLabel } from "@/lib/format";
import type { ReportStatus } from "@/lib/types";

interface AdminStatusFormProps {
  reportId: string;
  currentStatus: ReportStatus;
  initialNote: string | null;
}

export function AdminStatusForm({
  reportId,
  currentStatus,
  initialNote,
}: AdminStatusFormProps) {
  const router = useRouter();
  const allowedNext = ALLOWED_STATUS_TRANSITIONS[currentStatus] ?? [];
  const [selectedStatus, setSelectedStatus] = useState<ReportStatus | "">(
    allowedNext[0] ?? ""
  );
  const [note, setNote] = useState(initialNote ?? "");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  if (allowedNext.length === 0) {
    return (
      <div className="rounded border border-border bg-surface p-5 text-sm text-muted">
        This report is in a terminal status (
        <strong className="text-ink">{getStatusLabel(currentStatus)}</strong>).
        No further transitions are permitted.
      </div>
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedStatus) return;

    setError(null);
    setSuccess(null);
    setSubmitting(true);

    try {
      const res = await fetch(`/api/admin/reports/${reportId}/status`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          newStatus: selectedStatus,
          note,
        }),
      });

      const payload = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(payload.error ?? "Failed to update report status.");
        return;
      }

      setSuccess(`Status updated to ${getStatusLabel(selectedStatus)}.`);
      router.refresh();
    } catch {
      setError("Network error while updating report status.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-4 rounded border border-border bg-surface p-5"
    >
      <h2 className="font-serif text-lg font-semibold text-ink">
        Update Report Status
      </h2>

      {error && (
        <div
          role="alert"
          aria-live="polite"
          className="rounded border border-error/40 bg-error/5 p-3 text-xs text-error"
        >
          {error}
        </div>
      )}

      {success && (
        <div
          role="status"
          aria-live="polite"
          className="rounded border border-success/40 bg-success/5 p-3 text-xs text-success"
        >
          {success}
        </div>
      )}

      <div>
        <label
          htmlFor="next-status"
          className="block text-xs font-medium text-muted"
        >
          Next status
        </label>
        <select
          id="next-status"
          value={selectedStatus}
          onChange={(e) => setSelectedStatus(e.target.value as ReportStatus)}
          className="mt-1 block min-h-[44px] w-full rounded border border-border bg-surface px-3 text-sm text-ink"
        >
          {allowedNext.map((status) => (
            <option key={status} value={status}>
              {getStatusLabel(status)}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label
          htmlFor="admin-note"
          className="block text-xs font-medium text-muted"
        >
          Administrative note (visible to reporter)
        </label>
        <textarea
          id="admin-note"
          rows={3}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Record verification details, assignment reference, or rejection reason..."
          className="mt-1 block w-full rounded border border-border bg-surface p-3 text-sm text-ink"
        />
      </div>

      <button
        type="submit"
        disabled={submitting}
        className="flex min-h-[44px] w-full items-center justify-center rounded bg-accent px-4 text-sm font-medium text-white hover:bg-accent-hover disabled:opacity-60"
      >
        {submitting ? "Saving Update..." : "Save Status Update"}
      </button>
    </form>
  );
}
