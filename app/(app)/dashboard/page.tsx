import { requireActiveUserOrRedirect } from "@/lib/auth/guards";
import { getTodayAttendance, getThisWeekSummary } from "@/features/attendance/queries";
import { ClockCard } from "@/features/attendance/components/clock-card";
import { formatDuration, formatShortDate } from "@/lib/datetime";
import Link from "next/link";

export default async function DashboardPage() {
  const profile = await requireActiveUserOrRedirect();
  const [today, week] = await Promise.all([
    getTodayAttendance(profile.id),
    getThisWeekSummary(profile.id),
  ]);

  const firstName = profile.full_name.split(" ")[0];
  const weekTotal = week.reduce((sum, d) => sum + (d.total_minutes ?? 0), 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Good day, {firstName}</h1>
        <p className="text-sm text-muted-foreground">Here&apos;s your attendance for today.</p>
      </div>

      <ClockCard today={today} />

      <div className="rounded-xl border bg-background p-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-sm font-semibold">This week</h2>
          <Link href="/my-attendance" className="text-xs font-medium text-muted-foreground hover:underline">
            History →
          </Link>
        </div>
        {week.length === 0 ? (
          <p className="text-sm text-muted-foreground">No records yet this week.</p>
        ) : (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
            {week.map((d) => (
              <span key={d.work_date} className="text-muted-foreground">
                {formatShortDate(d.work_date).replace(/, \d{4}$/, "")}{" "}
                <span className="font-medium text-foreground">{formatDuration(d.total_minutes)}</span>
              </span>
            ))}
            <span className="ml-auto font-medium">
              Total <span className="tabular-nums">{formatDuration(weekTotal)}</span>
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
