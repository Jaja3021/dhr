import { requireAdminOrRedirect } from "@/lib/auth/guards";
import { getAttendanceRecords } from "@/features/attendance/queries";
import { CorrectionDialog } from "@/features/attendance/components/correction-dialog";
import { StatusBadge } from "@/features/attendance/components/status-badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatDuration, formatShortDate, formatTime } from "@/lib/datetime";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export default async function AttendanceRecordsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string; page?: string }>;
}) {
  await requireAdminOrRedirect();
  const params = await searchParams;
  const page = params.page ? Number(params.page) : 1;

  const { rows, total, pageSize } = await getAttendanceRecords({
    search: params.q,
    status: params.status,
    page,
  });

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Attendance Records</h1>
        <p className="text-sm text-muted-foreground">{total} total records</p>
      </div>

      <form className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
        <input
          type="search"
          name="q"
          defaultValue={params.q}
          placeholder="Search employee…"
          className="h-9 w-full rounded-md border bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring sm:w-64"
        />
        <StatusFilter defaultValue={params.status} />
        <button
          type="submit"
          className="h-9 rounded-md border bg-background px-3 text-sm font-medium hover:bg-muted"
        >
          Apply
        </button>
      </form>

      {rows.length === 0 ? (
        <div className="rounded-lg border bg-background py-16 text-center text-sm text-muted-foreground">
          No records match these filters.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border bg-background">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Employee</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Time In</TableHead>
                <TableHead>Time Out</TableHead>
                <TableHead>Total Hours</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell className="font-medium">{row.full_name}</TableCell>
                  <TableCell>{formatShortDate(row.work_date)}</TableCell>
                  <TableCell className="tabular-nums">{formatTime(row.time_in)}</TableCell>
                  <TableCell className="tabular-nums">{formatTime(row.time_out)}</TableCell>
                  <TableCell className="tabular-nums">{formatDuration(row.total_minutes)}</TableCell>
                  <TableCell>
                    <StatusBadge status={row.status} />
                    {row.is_corrected && (
                      <span className="ml-2 text-xs text-muted-foreground">(edited)</span>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    <CorrectionDialog record={row} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {totalPages > 1 && (
        <p className="text-xs text-muted-foreground">
          Page {page} of {totalPages}
        </p>
      )}
    </div>
  );
}

function StatusFilter({ defaultValue }: { defaultValue?: string }) {
  return (
    <Select name="status" defaultValue={defaultValue}>
      <SelectTrigger className="h-9 w-full sm:w-40">
        <SelectValue placeholder="All statuses" />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="working">Working</SelectItem>
        <SelectItem value="completed">Completed</SelectItem>
        <SelectItem value="incomplete">Incomplete</SelectItem>
      </SelectContent>
    </Select>
  );
}
