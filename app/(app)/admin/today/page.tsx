import { requireAdminOrRedirect } from "@/lib/auth/guards";
import { getDailyRoster } from "@/features/attendance/queries";
import { RosterTable } from "@/features/attendance/components/roster-table";
import { toWorkDate, formatLongDate } from "@/lib/datetime";

export default async function TodayAttendancePage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string; q?: string }>;
}) {
  await requireAdminOrRedirect();
  const params = await searchParams;
  const date = params.date || toWorkDate();
  const roster = await getDailyRoster(date);

  const filtered = params.q
    ? roster.filter(
        (r) =>
          r.full_name.toLowerCase().includes(params.q!.toLowerCase()) ||
          r.email.toLowerCase().includes(params.q!.toLowerCase()),
      )
    : roster;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Today&apos;s Attendance</h1>
        <p className="text-sm text-muted-foreground">{formatLongDate(date)}</p>
      </div>

      <RosterTable rows={filtered} />
    </div>
  );
}
