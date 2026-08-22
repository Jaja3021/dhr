import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { AttendanceLog } from "@/types/database";

export interface AuditLogRow extends AttendanceLog {
  employee_name: string | null;
  performed_by_name: string | null;
}

export async function getAuditLogs(opts: { limit?: number } = {}): Promise<AuditLogRow[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("attendance_logs")
    .select(
      // Rows involving a super_admin (as subject or as actor) are withheld
      // from regular admins by the logs_select_admin policy in
      // 0003_super_admin.sql — there is no filter to apply here.
      "*, employee:profiles!attendance_logs_user_id_fkey(full_name), performer:profiles!attendance_logs_performed_by_fkey(full_name)",
    )
    .order("created_at", { ascending: false })
    .limit(opts.limit ?? 100);

  return (data ?? []).map((row) => {
    const r = row as unknown as AttendanceLog & {
      employee: { full_name: string } | null;
      performer: { full_name: string } | null;
    };
    return {
      ...r,
      employee_name: r.employee?.full_name ?? null,
      performed_by_name: r.performer?.full_name ?? null,
    };
  });
}
