import { getStatusLabel, getStatusTone } from "@/lib/format";
import type { ReportStatus } from "@/lib/types";

export function StatusBadge({ status }: { status: ReportStatus }) {
  return (
    <span
      className={`inline-flex items-center rounded border px-2 py-0.5 text-xs font-medium ${getStatusTone(
        status
      )}`}
    >
      {getStatusLabel(status)}
    </span>
  );
}
