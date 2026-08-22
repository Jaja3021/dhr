import type { AttendanceDetail } from "@/types/database";
import { formatDuration, formatShortDate, formatTime } from "@/lib/datetime";

function escapeCsv(value: string): string {
  if (/[",\n]/.test(value)) return `"${value.replace(/"/g, '""')}"`;
  return value;
}

export function toCsv(rows: AttendanceDetail[]): string {
  const header = ["Employee", "Email", "Date", "Time In", "Time Out", "Total Hours", "Status"];
  const lines = rows.map((r) =>
    [
      r.full_name,
      r.email,
      formatShortDate(r.work_date),
      formatTime(r.time_in),
      formatTime(r.time_out),
      formatDuration(r.total_minutes),
      r.status,
    ]
      .map((v) => escapeCsv(String(v)))
      .join(","),
  );
  return [header.join(","), ...lines].join("\n");
}
