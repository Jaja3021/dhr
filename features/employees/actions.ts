"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Profile } from "@/types/database";
import {
  createEmployeeSchema,
  updateEmployeeSchema,
  setAccountStatusSchema,
} from "./schemas";

export type ActionResult = { ok: true } | { ok: false; error: string };

/**
 * The service-role client (createAdminClient) bypasses RLS entirely, which
 * is exactly what makes ban/delete/sign-out work — but it also means RLS's
 * concealment of super_admin rows (see 0003_super_admin.sql) does nothing to
 * stop a regular admin from banning or deleting one by guessed/leaked id
 * before those calls happen. This is the explicit check that stands in for
 * RLS on that path. Every action that reaches for createAdminClient() on an
 * existing profile must call this first.
 *
 * Uses the admin client to look up the real role (RLS would hide it), and
 * phrases the refusal as "not found" so a probing admin learns nothing.
 */
async function mayTargetProfile(actorRole: Profile["role"], targetId: string) {
  if (actorRole === "super_admin") return true;
  const adminClient = createAdminClient();
  const { data: target } = await adminClient
    .from("profiles")
    .select("role")
    .eq("id", targetId)
    .single();
  return target?.role !== "super_admin";
}

const NOT_FOUND = { ok: false, error: "Employee not found." } as const;

export type CreateEmployeeResult =
  | { ok: true; email: string; password: string }
  | { ok: false; error: string };

/**
 * Creates the auth.users row via the service-role admin API (only place in
 * the app this key is used) with an admin-chosen password, and marks the
 * account so the employee is forced to set their own password on first
 * login. profiles is populated automatically by the handle_new_user DB
 * trigger. No email is sent — the admin hands the credentials over directly.
 */
export async function createEmployeeAction(input: unknown): Promise<CreateEmployeeResult> {
  const admin = await requireAdmin();
  const parsed = createEmployeeSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };

  const adminClient = createAdminClient();

  const { data, error } = await adminClient.auth.admin.createUser({
    email: parsed.data.email,
    password: parsed.data.password,
    email_confirm: true,
    user_metadata: {
      full_name: parsed.data.fullName,
      role: parsed.data.role,
      must_change_password: true,
    },
  });

  if (error) return { ok: false, error: error.message };

  const supabase = await createClient();
  await supabase
    .from("profiles")
    .update({ created_by: admin.id })
    .eq("id", data.user.id);

  revalidatePath("/admin/employees");
  return { ok: true, email: parsed.data.email, password: parsed.data.password };
}

export async function updateEmployeeAction(input: unknown): Promise<ActionResult> {
  const admin = await requireAdmin();
  const parsed = updateEmployeeSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };

  if (!(await mayTargetProfile(admin.role, parsed.data.userId))) return NOT_FOUND;

  const supabase = await createClient();
  const { error } = await supabase
    .from("profiles")
    .update({
      full_name: parsed.data.fullName,
      employee_code: parsed.data.employeeCode || null,
      role: parsed.data.role,
    })
    .eq("id", parsed.data.userId);

  if (error) return { ok: false, error: error.message };

  revalidatePath("/admin/employees");
  revalidatePath(`/admin/employees/${parsed.data.userId}`);
  return { ok: true };
}

const deleteEmployeeSchema = z.object({ userId: z.string().uuid() });

/**
 * Permanently removes an account: auth.users row (service-role admin API),
 * which cascades to profiles. Two guardrails apply before that happens:
 *   1. An admin cannot delete their own account or the last active admin —
 *      the same "don't strand the org" rule as disabling one, but deletion
 *      has no DB trigger to catch it, so it's enforced here.
 *   2. `attendance.user_id` references profiles with ON DELETE RESTRICT, so
 *      if the employee has any attendance history the database itself
 *      rejects the delete — that history must survive. Disable the account
 *      instead in that case.
 */
export async function deleteEmployeeAction(input: unknown): Promise<ActionResult> {
  const admin = await requireAdmin();
  const parsed = deleteEmployeeSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const { userId } = parsed.data;

  if (userId === admin.id) {
    return { ok: false, error: "You cannot delete your own account." };
  }

  if (!(await mayTargetProfile(admin.role, userId))) return NOT_FOUND;

  const supabase = await createClient();
  const { data: target } = await supabase
    .from("profiles")
    .select("role, status")
    .eq("id", userId)
    .single();

  if (target?.role === "admin" && target.status === "active") {
    const { count } = await supabase
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .in("role", ["admin", "super_admin"])
      .eq("status", "active")
      .neq("id", userId);
    if (!count) {
      return { ok: false, error: "Cannot delete the last active admin." };
    }
  }

  const adminClient = createAdminClient();
  const { error } = await adminClient.auth.admin.deleteUser(userId);

  if (error) {
    if (error.message.toLowerCase().includes("foreign key") || error.code === "23503") {
      return {
        ok: false,
        error: "This employee has attendance records and can't be deleted. Disable the account instead.",
      };
    }
    return { ok: false, error: error.message };
  }

  revalidatePath("/admin/employees");
  return { ok: true };
}

/**
 * Disable/enable: three coordinated layers.
 * 1) profiles.status flips -> RLS denies data access immediately.
 * 2) auth ban -> no new logins.
 * 3) global sign-out -> existing sessions die on next token refresh.
 */
export async function setAccountStatusAction(input: unknown): Promise<ActionResult> {
  const admin = await requireAdmin();
  const parsed = setAccountStatusSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };

  if (!(await mayTargetProfile(admin.role, parsed.data.userId))) return NOT_FOUND;

  const supabase = await createClient();
  const { error: profileError } = await supabase
    .from("profiles")
    .update({ status: parsed.data.status })
    .eq("id", parsed.data.userId);

  if (profileError) return { ok: false, error: profileError.message };

  const adminClient = createAdminClient();
  if (parsed.data.status === "disabled") {
    await adminClient.auth.admin.updateUserById(parsed.data.userId, {
      ban_duration: "876000h",
    });
    await adminClient.auth.admin.signOut(parsed.data.userId, "global");
  } else {
    await adminClient.auth.admin.updateUserById(parsed.data.userId, {
      ban_duration: "none",
    });
  }

  revalidatePath("/admin/employees");
  revalidatePath(`/admin/employees/${parsed.data.userId}`);
  return { ok: true };
}
