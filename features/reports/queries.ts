import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { AttendanceDetail } from "@/types/database";

export interface ReportFilters {
  employeeId?: string;
  from?: string;
  to?: string;
  status?: string;
}

export async function getReportRows(filters: ReportFilters): Promise<AttendanceDetail[]> {
  const supabase = await createClient();
  let query = supabase
    .from("v_attendance_detail")
    .select("*")
    .order("work_date", { ascending: false })
    .limit(1000);

  if (filters.employeeId) query = query.eq("user_id", filters.employeeId);
  if (filters.from) query = query.gte("work_date", filters.from);
  if (filters.to) query = query.lte("work_date", filters.to);
  if (filters.status) query = query.eq("status", filters.status as AttendanceDetail["status"]);

  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []) as AttendanceDetail[];
}
