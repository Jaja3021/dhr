"use server";

import { revalidatePath } from "next/cache";
import { requireActiveUser, requireAdmin } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { clockActionSchema, correctionSchema } from "./schemas";

export type ActionResult = { ok: true } | { ok: false; error: string };

export async function clockInAction(input: unknown): Promise<ActionResult> {
  const user = await requireActiveUser();
  const parsed = clockActionSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };

  const supabase = await createClient();
  const { error } = await supabase.rpc("clock_in", {
    p_remarks: parsed.data.remarks || null,
  });

  if (error) return { ok: false, error: error.message };

  revalidatePath("/dashboard");
  revalidatePath("/my-attendance");
  revalidatePath("/admin");
  revalidatePath("/admin/today");
  void user;
  return { ok: true };
}

export async function clockOutAction(input: unknown): Promise<ActionResult> {
  const user = await requireActiveUser();
  const parsed = clockActionSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };

  const supabase = await createClient();
  const { error } = await supabase.rpc("clock_out", {
    p_remarks: parsed.data.remarks || null,
  });

  if (error) return { ok: false, error: error.message };

  revalidatePath("/dashboard");
  revalidatePath("/my-attendance");
  revalidatePath("/admin");
  revalidatePath("/admin/today");
  void user;
  return { ok: true };
}

export async function correctAttendanceAction(input: unknown): Promise<ActionResult> {
  await requireAdmin();
  const parsed = correctionSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };

  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_correct_attendance", {
    p_attendance_id: parsed.data.attendanceId,
    p_time_in: new Date(parsed.data.timeIn).toISOString(),
    p_time_out: parsed.data.timeOut ? new Date(parsed.data.timeOut).toISOString() : null,
    p_status: parsed.data.status,
    p_reason: parsed.data.reason,
  });

  if (error) return { ok: false, error: error.message };

  revalidatePath("/admin/attendance");
  revalidatePath("/admin/today");
  revalidatePath("/admin/audit-logs");
  return { ok: true };
}
