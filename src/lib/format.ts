import { REPORT_STATUSES, WASTE_CATEGORIES } from "./constants";
import type { ReportPriority, ReportStatus, WasteCategory } from "./types";

export function getPriorityLabel(
  priority?: ReportPriority,
  escalationLevel?: number
): string {
  const level = escalationLevel ?? 1;
  if (priority === "urgent" || level >= 3) {
    return `Urgent (${level}x)`;
  }
  if (priority === "elevated" || level >= 2) {
    return `Escalated (${level}x)`;
  }
  return "Normal";
}

export function getPriorityTone(
  priority?: ReportPriority,
  escalationLevel?: number
): string {
  const level = escalationLevel ?? 1;
  if (priority === "urgent" || level >= 3) {
    return "border-error/40 bg-error/10 text-error";
  }
  if (priority === "elevated" || level >= 2) {
    return "border-warning/40 bg-warning/10 text-warning";
  }
  return "border-border bg-page text-muted";
}

export function getCategoryLabel(category: WasteCategory): string {
  return (
    WASTE_CATEGORIES.find((c) => c.value === category)?.label ?? category
  );
}

export function getStatusLabel(status: ReportStatus): string {
  return REPORT_STATUSES.find((s) => s.value === status)?.label ?? status;
}

export function getStatusTone(status: ReportStatus): string {
  switch (status) {
    case "resolved":
      return "border-success/30 bg-success/10 text-success";
    case "assigned":
    case "verified":
      return "border-accent/30 bg-accent/10 text-accent";
    case "pending":
      return "border-warning/30 bg-warning/10 text-warning";
    case "rejected":
      return "border-error/30 bg-error/10 text-error";
  }
}

export function formatShortId(id: string): string {
  return id.slice(0, 8).toUpperCase();
}

export function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}
