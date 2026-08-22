import { TZDate } from "@date-fns/tz";
import { format } from "date-fns";

export const TIMEZONE = "Asia/Manila";

/** Current instant, viewed in Manila local time. */
export function nowInManila(): TZDate {
  return new TZDate(new Date(), TIMEZONE);
}

export function toManila(date: string | Date): TZDate {
  return new TZDate(new Date(date), TIMEZONE);
}

/** e.g. "Wednesday, August 19, 2026" */
export function formatLongDate(date: string | Date): string {
  return format(toManila(date), "EEEE, MMMM d, yyyy");
}

/** e.g. "Aug 19, 2026" */
export function formatShortDate(date: string | Date): string {
  return format(toManila(date), "MMM d, yyyy");
}

/** e.g. "8:05 AM" */
export function formatTime(date: string | Date | null | undefined): string {
  if (!date) return "—";
  return format(toManila(date), "h:mm a");
}

/** e.g. "2026-08-19" — the Manila-local calendar date, matching work_date. */
export function toWorkDate(date: string | Date = new Date()): string {
  return format(toManila(date), "yyyy-MM-dd");
}

/** Minutes → "9h 05m". 0 minutes -> "0h 00m". Null -> em dash. */
export function formatDuration(totalMinutes: number | null | undefined): string {
  if (totalMinutes === null || totalMinutes === undefined) return "—";
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return `${h}h ${String(m).padStart(2, "0")}m`;
}

/** Elapsed minutes between an open time_in and now, for the "34m elapsed" line. */
export function elapsedMinutesSince(isoTimestamp: string): number {
  const diffMs = Date.now() - new Date(isoTimestamp).getTime();
  return Math.max(0, Math.floor(diffMs / 60000));
}
