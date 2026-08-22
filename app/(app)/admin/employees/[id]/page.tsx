import { notFound } from "next/navigation";
import { requireAdminOrRedirect } from "@/lib/auth/guards";
import { getEmployeeById } from "@/features/employees/queries";
import { getMyAttendanceHistory } from "@/features/attendance/queries";
import { AttendanceTable } from "@/features/attendance/components/attendance-table";
import { StatusToggle } from "@/features/employees/components/status-toggle";
import { EditEmployeeDialog } from "@/features/employees/components/edit-employee-dialog";
import { Badge } from "@/components/ui/badge";

export default async function EmployeeDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireAdminOrRedirect();
  const { id } = await params;
  const employee = await getEmployeeById(id);
  if (!employee) notFound();

  const history = await getMyAttendanceHistory(id, { limit: 30 });

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight break-words">{employee.full_name}</h1>
          <p className="text-sm text-muted-foreground break-all">{employee.email}</p>
          <div className="mt-2 flex items-center gap-2">
            <Badge variant="secondary" className="capitalize">
              {employee.role}
            </Badge>
            <Badge variant={employee.status === "active" ? "secondary" : "outline"} className="capitalize">
              {employee.status}
            </Badge>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <EditEmployeeDialog employee={employee} />
          <StatusToggle userId={employee.id} status={employee.status} />
        </div>
      </div>

      <div>
        <h2 className="mb-3 text-sm font-semibold">Attendance History</h2>
        <AttendanceTable rows={history} />
      </div>
    </div>
  );
}
