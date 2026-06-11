import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { UserRole } from "@/types/database";

export interface UserBranch {
  id: string;
  code: string;
  name: string;
}

export interface UserProfile {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  role: UserRole;
  branch_id: string | null;
  is_active: boolean;
  branch: UserBranch | null;
}

/**
 * Fetches the authenticated user and their active profile joined with branch info.
 * Returns null if unauthenticated, missing profile, or deactivated.
 */
export async function getCurrentUserProfile(): Promise<UserProfile | null> {
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return null;
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select(
      "id, full_name, email, phone, role, branch_id, is_active, branch:branches(id, code, name)"
    )
    .eq("id", user.id)
    .maybeSingle();

  if (profileError || !profile || !profile.is_active) {
    return null;
  }

  const branchValue = Array.isArray(profile.branch)
    ? (profile.branch[0] ?? null)
    : (profile.branch ?? null);

  return {
    id: profile.id,
    full_name: profile.full_name,
    email: profile.email,
    phone: profile.phone,
    role: profile.role,
    branch_id: profile.branch_id,
    is_active: profile.is_active,
    branch: branchValue,
  };
}

/**
 * Ensures an active authenticated staff profile exists; otherwise redirects to /login.
 */
export async function requireAuth(): Promise<UserProfile> {
  const profile = await getCurrentUserProfile();
  if (!profile) {
    redirect("/login");
  }
  return profile;
}

/**
 * Ensures the current user is an active super_admin; otherwise redirects to /.
 */
export async function requireSuperAdmin(): Promise<UserProfile> {
  const profile = await requireAuth();
  if (profile.role !== "super_admin") {
    redirect("/");
  }
  return profile;
}
