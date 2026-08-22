import { requireAdminOrRedirect } from "@/lib/auth/guards";
import { getEmployees } from "@/features/employees/queries";
import { getReportRows } from "@/features/reports/queries";
import { AttendanceTable } from "@/features/attendance/components/attendance-table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ employeeId?: string; from?: string; to?: string; status?: string }>;
}) {
  await requireAdminOrRedirect();
  const params = await searchParams;
  const [employees, rows] = await Promise.all([
    getEmployees(),
    getReportRows(params),
  ]);

  const exportQs = new URLSearchParams(
    Object.entries(params).filter(([, v]) => !!v) as [string, string][],
  ).toString();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Reports</h1>
        <p className="text-sm text-muted-foreground">{rows.length} matching records</p>
      </div>

      <form className="space-y-3">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium text-muted-foreground">Employee</label>
            <Select name="employeeId" defaultValue={params.employeeId}>
              <SelectTrigger className="h-9 w-full">
                <SelectValue placeholder="All employees" />
              </SelectTrigger>
              <SelectContent>
                {employees.map((e) => (
                  <SelectItem key={e.id} value={e.id}>
                    {e.full_name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium text-muted-foreground">From</label>
            <input
              type="date"
              name="from"
              defaultValue={params.from}
              className="h-9 w-full rounded-md border bg-background px-3 text-sm"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium text-muted-foreground">To</label>
            <input
              type="date"
              name="to"
              defaultValue={params.to}
              className="h-9 w-full rounded-md border bg-background px-3 text-sm"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium text-muted-foreground">Status</label>
            <Select name="status" defaultValue={params.status}>
              <SelectTrigger className="h-9 w-full">
                <SelectValue placeholder="All statuses" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="working">Working</SelectItem>
                <SelectItem value="completed">Completed</SelectItem>
                <SelectItem value="incomplete">Incomplete</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row">
          <button
            type="submit"
            className="h-9 rounded-md border bg-background px-3 text-sm font-medium hover:bg-muted"
          >
            Search
          </button>

          <a
            href={`/api/export/csv${exportQs ? `?${exportQs}` : ""}`}
            className="inline-flex h-9 items-center justify-center rounded-md bg-zinc-900 px-3 text-sm font-medium text-zinc-50 hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900"
          >
            Export CSV
          </a>
        </div>
      </form>

      <AttendanceTable rows={rows} />
    </div>
  );
}
