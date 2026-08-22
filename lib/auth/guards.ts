import "server-only";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Profile } from "@/types/database";

export class AuthError extends Error {}

// Every Server Action and every RSC data loader that touches user data must
// call one of these first — never trust a role/id passed as an argument.

export async function getCurrentProfile(): Promise<Profile | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();

  return profile;
}

/** For Server Actions: throws instead of redirecting. */
export async function requireActiveUser(): Promise<Profile> {
  const profile = await getCurrentProfile();
  if (!profile) throw new AuthError("Not authenticated");
  if (profile.status !== "active") throw new AuthError("Account disabled");
  return profile;
}

/** Admin area access — both admin tiers pass. */
export async function requireAdmin(): Promise<Profile> {
  const profile = await requireActiveUser();
  if (profile.role !== "admin" && profile.role !== "super_admin") {
    throw new AuthError("Admin access required");
  }
  return profile;
}

/** Owner-only. Reserved for surfaces a regular admin must never reach. */
export async function requireSuperAdmin(): Promise<Profile> {
  const profile = await requireActiveUser();
  if (profile.role !== "super_admin") throw new AuthError("Not found");
  return profile;
}

/** For Server Components: redirects instead of throwing. */
export async function requireActiveUserOrRedirect(): Promise<Profile> {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (profile.status !== "active") redirect("/account-disabled");
  return profile;
}

export async function requireAdminOrRedirect(): Promise<Profile> {
  const profile = await requireActiveUserOrRedirect();
  if (profile.role !== "admin" && profile.role !== "super_admin") redirect("/dashboard");
  return profile;
}

export async function requireSuperAdminOrRedirect(): Promise<Profile> {
  const profile = await requireActiveUserOrRedirect();
  if (profile.role !== "super_admin") redirect("/dashboard");
  return profile;
}
