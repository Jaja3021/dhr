import { requireActiveUserOrRedirect } from "@/lib/auth/guards";
import { getMyAttendanceHistory } from "@/features/attendance/queries";
import { AttendanceTable } from "@/features/attendance/components/attendance-table";
import { formatDuration } from "@/lib/datetime";

export default async function MyAttendancePage() {
  const profile = await requireActiveUserOrRedirect();
  const history = await getMyAttendanceHistory(profile.id);
  const totalMinutes = history.reduce((sum, r) => sum + (r.total_minutes ?? 0), 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">My Attendance</h1>
          <p className="text-sm text-muted-foreground">Your last 60 recorded days.</p>
        </div>
        <p className="text-sm text-muted-foreground">
          Total <span className="font-medium text-foreground tabular-nums">{formatDuration(totalMinutes)}</span>
        </p>
      </div>

      <AttendanceTable rows={history} />
    </div>
  );
}
