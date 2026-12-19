"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { formatDate } from "@/lib/format";
import type { AccountStatus, Profile } from "@/lib/types";

interface AdminSolverTableProps {
  solvers: Profile[];
}

export function AdminSolverTable({ solvers }: AdminSolverTableProps) {
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function updateStatus(solverId: string, accountStatus: AccountStatus) {
    setError(null);
    setBusyId(solverId);
    try {
      const res = await fetch(`/api/admin/solvers/${solverId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accountStatus }),
      });
      const payload = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(payload.error ?? "Failed to update solver account.");
        return;
      }
      router.refresh();
    } catch {
      setError("Network error while updating solver status.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section aria-labelledby="solvers-heading" className="space-y-3">
      <h2 id="solvers-heading" className="font-serif text-xl font-semibold text-ink">
        Problem Solver Accounts ({solvers.length})
      </h2>

      {error && (
        <div
          role="alert"
          className="rounded border border-error/40 bg-error/5 p-3 text-xs text-error"
        >
          {error}
        </div>
      )}

      {solvers.length === 0 ? (
        <div className="rounded border border-border bg-surface p-6 text-sm text-muted">
          No Problem Solver applications recorded yet.
        </div>
      ) : (
        <div className="overflow-x-auto rounded border border-border bg-surface">
          <table className="w-full min-w-[640px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-border bg-page text-xs uppercase tracking-wider text-muted">
                <th className="px-4 py-3 font-medium">Name</th>
                <th className="px-4 py-3 font-medium">Email</th>
                <th className="px-4 py-3 font-medium">Applied</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {solvers.map((solver) => (
                <tr key={solver.id} className="hover:bg-page/50">
                  <td className="px-4 py-3 font-medium text-ink">
                    {solver.full_name}
                  </td>
                  <td className="px-4 py-3 text-muted">{solver.email}</td>
                  <td className="px-4 py-3 text-muted">
                    {formatDate(solver.created_at)}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs uppercase text-ink">
                    {solver.account_status}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-2">
                      {solver.account_status !== "approved" && (
                        <button
                          type="button"
                          disabled={busyId === solver.id}
                          onClick={() => updateStatus(solver.id, "approved")}
                          className="min-h-[36px] rounded bg-accent px-3 text-xs font-medium text-white hover:bg-accent-hover disabled:opacity-60"
                        >
                          Approve
                        </button>
                      )}
                      {solver.account_status === "pending" && (
                        <button
                          type="button"
                          disabled={busyId === solver.id}
                          onClick={() => updateStatus(solver.id, "rejected")}
                          className="min-h-[36px] rounded border border-error/40 px-3 text-xs font-medium text-error hover:bg-error/5 disabled:opacity-60"
                        >
                          Reject
                        </button>
                      )}
                      {solver.account_status === "approved" && (
                        <button
                          type="button"
                          disabled={busyId === solver.id}
                          onClick={() => updateStatus(solver.id, "suspended")}
                          className="min-h-[36px] rounded border border-warning/40 px-3 text-xs font-medium text-warning hover:bg-warning/5 disabled:opacity-60"
                        >
                          Suspend
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
