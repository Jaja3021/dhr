import Link from "next/link";
import { requireAdminOrRedirect } from "@/lib/auth/guards";
import { getEmployees } from "@/features/employees/queries";
import { EmployeesTable } from "@/features/employees/components/employees-table";
import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";

export default async function EmployeesPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const admin = await requireAdminOrRedirect();
  const params = await searchParams;
  const employees = await getEmployees({ search: params.q });

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Employees</h1>
          <p className="text-sm text-muted-foreground">{employees.length} accounts</p>
        </div>
        <Button render={<Link href="/admin/employees/new" />} nativeButton={false} className="w-full sm:w-auto">
          <Plus className="h-4 w-4" />
          Add Employee
        </Button>
      </div>

      <form className="max-w-full sm:max-w-sm">
        <input
          type="search"
          name="q"
          defaultValue={params.q}
          placeholder="Search by name or email…"
          className="h-9 w-full rounded-md border bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
      </form>

      <EmployeesTable rows={employees} currentUserId={admin.id} />
    </div>
  );
}
