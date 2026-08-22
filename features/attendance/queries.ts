import "server-only";
import { createClient } from "@/lib/supabase/server";
import { toWorkDate } from "@/lib/datetime";
import type { Attendance, AttendanceDetail, RosterRow } from "@/types/database";

/** Today's attendance row for the current user, or null if not clocked in yet. */
export async function getTodayAttendance(userId: string): Promise<Attendance | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("attendance")
    .select("*")
    .eq("user_id", userId)
    .eq("work_date", toWorkDate())
    .maybeSingle();
  return data;
}

export async function getMyAttendanceHistory(
  userId: string,
  opts: { from?: string; to?: string; limit?: number } = {},
): Promise<Attendance[]> {
  const supabase = await createClient();
  let query = supabase
    .from("attendance")
    .select("*")
    .eq("user_id", userId)
    .order("work_date", { ascending: false })
    .limit(opts.limit ?? 60);

  if (opts.from) query = query.gte("work_date", opts.from);
  if (opts.to) query = query.lte("work_date", opts.to);

  const { data } = await query;
  return data ?? [];
}

/** This week's minutes, Mon-Sun, for the mini weekly summary card. */
export async function getThisWeekSummary(userId: string) {
  const supabase = await createClient();
  const now = new Date();
  const day = now.getDay(); // 0 = Sunday
  const diffToMonday = day === 0 ? -6 : 1 - day;
  const monday = new Date(now);
  monday.setDate(now.getDate() + diffToMonday);
  const mondayStr = toWorkDate(monday);

  const { data } = await supabase
    .from("attendance")
    .select("work_date, total_minutes")
    .eq("user_id", userId)
    .gte("work_date", mondayStr)
    .order("work_date", { ascending: true });

  return data ?? [];
}

/** Admin: full daily roster (active employees, today's status). */
export async function getDailyRoster(date: string): Promise<RosterRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("fn_daily_roster_guarded", {
    p_date: date,
  });
  if (error) throw error;
  return (data ?? []) as unknown as RosterRow[];
}

export interface AttendanceFilters {
  search?: string;
  status?: string;
  from?: string;
  to?: string;
  page?: number;
  pageSize?: number;
}

/** Admin: filtered/paginated attendance records across all employees. */
export async function getAttendanceRecords(filters: AttendanceFilters) {
  const supabase = await createClient();
  const page = filters.page ?? 1;
  const pageSize = filters.pageSize ?? 25;
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  let query = supabase
    .from("v_attendance_detail")
    .select("*", { count: "exact" })
    .order("work_date", { ascending: false })
    .range(from, to);

  if (filters.status) query = query.eq("status", filters.status as AttendanceDetail["status"]);
  if (filters.from) query = query.gte("work_date", filters.from);
  if (filters.to) query = query.lte("work_date", filters.to);
  if (filters.search) {
    query = query.or(
      `full_name.ilike.%${filters.search}%,email.ilike.%${filters.search}%`,
    );
  }

  const { data, count, error } = await query;
  if (error) throw error;
  return { rows: (data ?? []) as AttendanceDetail[], total: count ?? 0, page, pageSize };
}
