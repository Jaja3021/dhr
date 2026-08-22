import Link from "next/link";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import type { Profile } from "@/types/database";
import { StatusToggle } from "./status-toggle";
import { DeleteEmployeeButton } from "./delete-employee-button";

export function EmployeesTable({
  rows,
  currentUserId,
}: {
  rows: Profile[];
  currentUserId: string;
}) {
  if (rows.length === 0) {
    return (
      <div className="rounded-lg border bg-background py-16 text-center text-sm text-muted-foreground">
        No employees match this search.
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-lg border bg-background">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Name</TableHead>
            <TableHead>Email</TableHead>
            <TableHead>Role</TableHead>
            <TableHead>Status</TableHead>
            <TableHead className="text-right">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((p) => (
            <TableRow key={p.id}>
              <TableCell className="font-medium">
                <Link href={`/admin/employees/${p.id}`} className="hover:underline">
                  {p.full_name}
                </Link>
              </TableCell>
              <TableCell className="text-muted-foreground">{p.email}</TableCell>
              <TableCell className="capitalize">{p.role}</TableCell>
              <TableCell>
                <Badge variant={p.status === "active" ? "secondary" : "outline"} className="capitalize">
                  {p.status}
                </Badge>
              </TableCell>
              <TableCell className="text-right">
                <div className="flex items-center justify-end gap-2">
                  <StatusToggle userId={p.id} status={p.status} />
                  {p.id !== currentUserId && (
                    <DeleteEmployeeButton userId={p.id} name={p.full_name} />
                  )}
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
