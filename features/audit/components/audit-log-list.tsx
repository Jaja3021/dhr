import { formatLongDate, formatTime } from "@/lib/datetime";
import type { AuditLogRow } from "../queries";

const ACTION_LABEL: Record<AuditLogRow["action"], string> = {
  clock_in: "Timed In",
  clock_out: "Timed Out",
  create: "Created attendance record",
  correct: "Corrected attendance",
  auto_incomplete: "Auto-marked incomplete (system)",
};

function describeChange(row: AuditLogRow): string | null {
  if (!row.changed_fields?.length) return null;
  const old = row.old_value as Record<string, unknown> | null;
  const next = row.new_value as Record<string, unknown> | null;
  return row.changed_fields
    .map((field) => {
      const from = old?.[field] ? String(old[field]) : "—";
      const to = next?.[field] ? String(next[field]) : "—";
      return `${field}: ${from} → ${to}`;
    })
    .join(" · ");
}

export function AuditLogList({ rows }: { rows: AuditLogRow[] }) {
  if (rows.length === 0) {
    return (
      <div className="rounded-lg border bg-background py-16 text-center text-sm text-muted-foreground">
        No audit activity yet.
      </div>
    );
  }

  return (
    <div className="divide-y rounded-lg border bg-background">
      {rows.map((row) => (
        <div key={row.id} className="p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-medium">
              {row.performed_by_name ?? "System"}{" "}
              <span className="font-normal text-muted-foreground">
                {ACTION_LABEL[row.action]}
              </span>
              {row.employee_name && row.action !== "clock_in" && row.action !== "clock_out" && (
                <span className="font-normal text-muted-foreground"> for {row.employee_name}</span>
              )}
            </p>
            <p className="text-xs text-muted-foreground">
              {formatLongDate(row.created_at)} · {formatTime(row.created_at)}
            </p>
          </div>
          {describeChange(row) && (
            <p className="mt-1 text-xs text-muted-foreground">{describeChange(row)}</p>
          )}
          {row.reason && (
            <p className="mt-2 rounded-md bg-muted/50 px-3 py-2 text-sm">
              &ldquo;{row.reason}&rdquo;
            </p>
          )}
        </div>
      ))}
    </div>
  );
}
