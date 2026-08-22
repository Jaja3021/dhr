import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { AssignableRole, Profile } from "@/types/database";

export interface EmployeeFilters {
  search?: string;
  status?: "active" | "disabled";
  role?: AssignableRole;
}

// The employee directory lists staff, never the hidden owner account. RLS
// (0003_super_admin.sql) already withholds super_admin rows from a regular
// admin; this keeps them out of the list for a super_admin too, so the page
// reads the same for everyone and nothing leaks through a shared screen.
export async function getEmployees(filters: EmployeeFilters = {}): Promise<Profile[]> {
  const supabase = await createClient();
  let query = supabase
    .from("profiles")
    .select("*")
    .neq("role", "super_admin")
    .order("full_name", { ascending: true });

  if (filters.status) query = query.eq("status", filters.status);
  if (filters.role) query = query.eq("role", filters.role);
  if (filters.search) {
    query = query.or(
      `full_name.ilike.%${filters.search}%,email.ilike.%${filters.search}%`,
    );
  }

  const { data } = await query;
  return data ?? [];
}

export async function getEmployeeById(id: string): Promise<Profile | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", id)
    .neq("role", "super_admin")
    .maybeSingle();
  return data;
}

export async function getEmployeeCounts() {
  const supabase = await createClient();
  const { data } = await supabase.from("profiles").select("status").neq("role", "super_admin");
  const total = data?.length ?? 0;
  const active = data?.filter((p) => p.status === "active").length ?? 0;
  return { total, active, disabled: total - active };
}
