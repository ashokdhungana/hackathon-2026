"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { validateImageFile } from "@/lib/validation";
import type { ReportStatus } from "@/lib/types";

interface SolverProgressFormProps {
  reportId: string;
  userId: string;
  currentStatus: ReportStatus;
  initialCompletionNote: string | null;
}

export function SolverProgressForm({
  reportId,
  userId,
  currentStatus,
  initialCompletionNote,
}: SolverProgressFormProps) {
  const router = useRouter();
  const [newStatus, setNewStatus] = useState<"assigned" | "resolved">("resolved");
  const [note, setNote] = useState(initialCompletionNote ?? "");
  const [evidenceFile, setEvidenceFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  if (currentStatus !== "assigned") {
    return (
      <div className="rounded border border-border bg-surface p-5 text-sm text-muted">
        This report is currently <strong className="text-ink">{currentStatus}</strong> and
        no further solver updates are required.
      </div>
    );
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const err = validateImageFile({ type: file.type, size: file.size });
    if (err) {
      setError(err);
      return;
    }
    setError(null);
    setEvidenceFile(file);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (!note.trim()) {
      setError("Please enter a progress or completion note.");
      return;
    }

    setSubmitting(true);
    try {
      let evidencePath: string | null = null;
      if (evidenceFile) {
        const supabase = createClient();
        const ext =
          evidenceFile.type === "image/png"
            ? "png"
            : evidenceFile.type === "image/webp"
            ? "webp"
            : "jpg";
        evidencePath = `${userId}/evidence-${crypto.randomUUID()}.${ext}`;
        const { error: uploadError } = await supabase.storage
          .from("report-images")
          .upload(evidencePath, evidenceFile, {
            contentType: evidenceFile.type,
            upsert: false,
          });
        if (uploadError) {
          setError(`Evidence upload failed: ${uploadError.message}`);
          return;
        }
      }

      const res = await fetch(`/api/solver/reports/${reportId}/progress`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          newStatus,
          completionNote: note.trim(),
          completionImagePath: evidencePath,
        }),
      });

      const payload = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(payload.error ?? "Failed to submit progress.");
        return;
      }

      setSuccess(
        newStatus === "resolved"
          ? "Completion evidence submitted and report marked Resolved."
          : "Progress note recorded."
      );
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to submit solver update."
      );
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
        Update Work Progress &amp; Evidence
      </h2>

      {error && (
        <div
          role="alert"
          className="rounded border border-error/40 bg-error/5 p-3 text-xs text-error"
        >
          {error}
        </div>
      )}

      {success && (
        <div
          role="status"
          className="rounded border border-success/40 bg-success/5 p-3 text-xs text-success"
        >
          {success}
        </div>
      )}

      <div>
        <label
          htmlFor="solver-status"
          className="block text-xs font-medium text-muted"
        >
          Action
        </label>
        <select
          id="solver-status"
          value={newStatus}
          onChange={(e) =>
            setNewStatus(e.target.value as "assigned" | "resolved")
          }
          className="mt-1 block min-h-[44px] w-full rounded border border-border bg-surface px-3 text-sm text-ink"
        >
          <option value="assigned">Save progress update (keep Assigned)</option>
          <option value="resolved">Submit completion evidence (mark Resolved)</option>
        </select>
      </div>

      <div>
        <label
          htmlFor="solver-note"
          className="block text-xs font-medium text-muted"
        >
          Work / completion note
        </label>
        <textarea
          id="solver-note"
          rows={3}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Describe actions taken at the site..."
          className="mt-1 block w-full rounded border border-border bg-surface p-3 text-sm text-ink"
        />
      </div>

      <div>
        <label
          htmlFor="solver-evidence"
          className="block text-xs font-medium text-muted"
        >
          Completion evidence photo (optional, JPEG/PNG/WebP max 5 MB)
        </label>
        <input
          id="solver-evidence"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={handleFileChange}
          className="mt-1 block w-full text-xs text-muted file:mr-3 file:min-h-[40px] file:rounded file:border file:border-border file:bg-page file:px-3 file:text-xs file:font-medium file:text-ink"
        />
      </div>

      <button
        type="submit"
        disabled={submitting}
        className="flex min-h-[44px] w-full items-center justify-center rounded bg-accent px-4 text-sm font-medium text-white hover:bg-accent-hover disabled:opacity-60"
      >
        {submitting ? "Submitting..." : "Submit Update"}
      </button>
    </form>
  );
}
