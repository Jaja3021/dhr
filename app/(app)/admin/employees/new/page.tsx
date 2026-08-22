import { requireAdminOrRedirect } from "@/lib/auth/guards";
import { CreateEmployeeForm } from "@/features/employees/components/create-employee-form";

export default async function NewEmployeePage() {
  await requireAdminOrRedirect();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Create User</h1>
        <p className="text-sm text-muted-foreground">
          Create a new employee or admin account and set their initial password.
        </p>
      </div>

      <CreateEmployeeForm />
    </div>
  );
}
