import { getPriorityLabel, getPriorityTone } from "@/lib/format";
import type { ReportPriority } from "@/lib/types";

export function PriorityBadge({
  priority,
  escalationLevel,
}: {
  priority?: ReportPriority;
  escalationLevel?: number;
}) {
  const level = escalationLevel ?? 1;
  if (level <= 1 && (!priority || priority === "normal")) {
    return (
      <span className="inline-flex items-center rounded border border-border bg-page px-2 py-0.5 text-xs text-muted">
        Normal
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center rounded border px-2 py-0.5 text-xs font-medium ${getPriorityTone(
        priority,
        escalationLevel
      )}`}
    >
      {getPriorityLabel(priority, escalationLevel)}
    </span>
  );
}
