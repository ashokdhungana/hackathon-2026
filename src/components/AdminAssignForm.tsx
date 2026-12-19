"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import type { Profile, ReportStatus } from "@/lib/types";

interface AdminAssignFormProps {
  reportId: string;
  currentStatus: ReportStatus;
  currentSolverId: string | null;
  solvers: Profile[];
}

export function AdminAssignForm({
  reportId,
  currentStatus,
  currentSolverId,
  solvers,
}: AdminAssignFormProps) {
  const router = useRouter();
  const [solverId, setSolverId] = useState(currentSolverId ?? solvers[0]?.id ?? "");
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  if (currentStatus === "resolved" || currentStatus === "rejected") {
    return null;
  }

  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        if (!solverId) return;
        setError(null);
        setSuccess(null);
        setSubmitting(true);
        try {
          const res = await fetch(`/api/admin/reports/${reportId}/assign`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ solverId, note }),
          });
          const payload = (await res.json()) as { error?: string };
          if (!res.ok) {
            setError(payload.error ?? "Assignment failed.");
            return;
          }
          setSuccess("Report assigned to Problem Solver.");
          router.refresh();
        } catch {
          setError("Network error while assigning report.");
        } finally {
          setSubmitting(false);
        }
      }}
      className="space-y-4 rounded border border-border bg-surface p-5"
    >
      <h2 className="font-serif text-lg font-semibold text-ink">
        Assign Problem Solver
      </h2>

      {error && (
        <div className="rounded border border-error/40 bg-error/5 p-3 text-xs text-error">
          {error}
        </div>
      )}

      {success && (
        <div className="rounded border border-success/40 bg-success/5 p-3 text-xs text-success">
          {success}
        </div>
      )}

      {solvers.length === 0 ? (
        <p className="text-xs text-muted">
          No approved Problem Solvers available. Approve a solver account on{" "}
          <code>/admin</code> first.
        </p>
      ) : (
        <>
          <div>
            <label
              htmlFor="assign-solver"
              className="block text-xs font-medium text-muted"
            >
              Approved Problem Solver
            </label>
            <select
              id="assign-solver"
              value={solverId}
              onChange={(e) => setSolverId(e.target.value)}
              className="mt-1 block min-h-[44px] w-full rounded border border-border bg-surface px-3 text-sm text-ink"
            >
              {solvers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.full_name} ({s.email})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label
              htmlFor="assign-note"
              className="block text-xs font-medium text-muted"
            >
              Assignment note (optional)
            </label>
            <input
              id="assign-note"
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g., Assigned for field verification and cleanup"
              className="mt-1 block min-h-[44px] w-full rounded border border-border bg-surface px-3 text-sm text-ink"
            />
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="flex min-h-[44px] w-full items-center justify-center rounded border border-accent bg-surface px-4 text-sm font-medium text-accent hover:bg-accent hover:text-white disabled:opacity-60"
          >
            {submitting ? "Assigning..." : "Assign to Solver"}
          </button>
        </>
      )}
    </form>
  );
}
