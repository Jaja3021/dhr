import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatDuration, formatShortDate, formatTime } from "@/lib/datetime";
import type { Attendance } from "@/types/database";
import { StatusBadge } from "./status-badge";

export function AttendanceTable({
  rows,
}: {
  rows: (Attendance & { full_name?: string })[];
}) {
  if (rows.length === 0) {
    return (
      <div className="rounded-lg border bg-background py-16 text-center text-sm text-muted-foreground">
        No attendance records for this period.
      </div>
    );
  }

  const showName = rows[0].full_name !== undefined;

  return (
    <div className="overflow-x-auto rounded-lg border bg-background">
      <Table>
        <TableHeader>
          <TableRow>
            {showName && <TableHead>Name</TableHead>}
            <TableHead>Date</TableHead>
            <TableHead>Time In</TableHead>
            <TableHead>Time Out</TableHead>
            <TableHead>Total Hours</TableHead>
            <TableHead>Status</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={row.id}>
              {showName && <TableCell className="font-medium">{row.full_name}</TableCell>}
              <TableCell className="font-medium">{formatShortDate(row.work_date)}</TableCell>
              <TableCell className="tabular-nums">{formatTime(row.time_in)}</TableCell>
              <TableCell className="tabular-nums">{formatTime(row.time_out)}</TableCell>
              <TableCell className="tabular-nums">{formatDuration(row.total_minutes)}</TableCell>
              <TableCell>
                <StatusBadge status={row.status} />
                {row.is_corrected && (
                  <span className="ml-2 text-xs text-muted-foreground">(edited)</span>
                )}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
