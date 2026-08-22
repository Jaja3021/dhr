import Link from "next/link";
import { requireAdminOrRedirect } from "@/lib/auth/guards";
import { getDailyRoster } from "@/features/attendance/queries";
import { toWorkDate, formatTime, elapsedMinutesSince, formatLongDate } from "@/lib/datetime";
import { Card, CardContent } from "@/components/ui/card";
import { StatusBadge } from "@/features/attendance/components/status-badge";

export default async function AdminDashboardPage() {
  await requireAdminOrRedirect();
  const today = toWorkDate();
  const roster = await getDailyRoster(today);

  const working = roster.filter((r) => r.status === "working");
  const completed = roster.filter((r) => r.status === "completed");
  const incomplete = roster.filter((r) => r.status === "incomplete");
  const absent = roster.filter((r) => r.status === "absent");

  const cards = [
    { label: "Employees", value: roster.length, hint: `${roster.length} active` },
    { label: "Timed In", value: working.length, hint: "currently working" },
    { label: "Timed Out", value: completed.length, hint: "completed today" },
    { label: "Absent", value: absent.length, hint: "no record today" },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Overview</h1>
        <p className="text-sm text-muted-foreground">{formatLongDate(today)}</p>
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {cards.map((c) => (
          <Card key={c.label}>
            <CardContent className="p-5">
              <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-muted-foreground">
                {c.label}
              </p>
              <p className="mt-1 text-3xl font-semibold tabular-nums">{c.value}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">{c.hint}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardContent className="p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-semibold">Currently Working</h2>
            <Link href="/admin/today" className="text-xs font-medium text-muted-foreground hover:underline">
              View all →
            </Link>
          </div>
          {working.length === 0 ? (
            <p className="text-sm text-muted-foreground">No one is currently timed in.</p>
          ) : (
            <div className="divide-y">
              {working.map((r) => (
                <div key={r.user_id} className="flex items-center justify-between py-3">
                  <div>
                    <p className="text-sm font-medium">{r.full_name}</p>
                    <p className="text-xs text-muted-foreground">
                      In {formatTime(r.time_in)} · {elapsedMinutesSince(r.time_in!)}m elapsed
                    </p>
                  </div>
                  <StatusBadge status="working" />
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {incomplete.length > 0 && (
        <Card className="border-amber-200 bg-amber-50/60 dark:border-amber-900 dark:bg-amber-950/20">
          <CardContent className="p-6">
            <p className="text-sm font-medium text-amber-800 dark:text-amber-400">
              Needs attention
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              {incomplete.length} record{incomplete.length === 1 ? "" : "s"} missing a time out.{" "}
              <Link href="/admin/attendance?status=incomplete" className="font-medium underline">
                Review →
              </Link>
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
