"use server";

import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { ActionResult } from "@/lib/types";
import type { Tables } from "@/types/database";
import {
  branchFormSchema,
  cohortFormSchema,
  courseFormSchema,
  createModuleSchema,
  createStaffSchema,
  deleteModuleSchema,
  moveModuleSchema,
  toggleActiveSchema,
  toggleCohortFlagSchema,
  updateBranchSchema,
  updateCohortSchema,
  updateCourseSchema,
  updateModuleSchema,
  updateStaffSchema,
} from "@/lib/validations/admin";

type AdminContext =
  | {
      ok: true;
      userId: string;
      supabase: Awaited<ReturnType<typeof createClient>>;
    }
  | { ok: false; error: string };

async function assertSuperAdmin(): Promise<AdminContext> {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { ok: false, error: "Authentication required." };
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("id, role, is_active")
    .eq("id", user.id)
    .maybeSingle();

  if (profileError || !profile || !profile.is_active) {
    return { ok: false, error: "Active staff profile required." };
  }

  if (profile.role !== "super_admin") {
    return { ok: false, error: "Forbidden: Super Admin access required." };
  }

  return { ok: true, userId: user.id, supabase };
}

function formatPgError(error: { code?: string; message: string }, fallback: string): string {
  if (error.code === "23505") {
    return "A record with this unique code or identifier already exists.";
  }
  if (error.code === "23503") {
    return "This record is referenced by other data and cannot be modified or removed.";
  }
  return error.message || fallback;
}

function revalidateAdminPages() {
  revalidatePath("/admin");
  revalidatePath("/");
}

// ---------------------------------------------------------------------------
// Branches
// ---------------------------------------------------------------------------
export async function createBranchAction(
  input: unknown
): Promise<ActionResult<Tables<"branches">>> {
  const ctx = await assertSuperAdmin();
  if (!ctx.ok) return ctx;

  const parsed = branchFormSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid branch input." };
  }

  const { data, error } = await ctx.supabase
    .from("branches")
    .insert({
      code: parsed.data.code,
      name: parsed.data.name,
      city: parsed.data.city || null,
      address: parsed.data.address || null,
      is_active: parsed.data.is_active,
    })
    .select("*")
    .single();

  if (error) {
    return { ok: false, error: formatPgError(error, "Failed to create branch.") };
  }

  revalidateAdminPages();
  return { ok: true, data };
}

export async function updateBranchAction(
  input: unknown
): Promise<ActionResult<Tables<"branches">>> {
  const ctx = await assertSuperAdmin();
  if (!ctx.ok) return ctx;

  const parsed = updateBranchSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid branch input." };
  }

  const { data, error } = await ctx.supabase
    .from("branches")
    .update({
      code: parsed.data.code,
      name: parsed.data.name,
      city: parsed.data.city || null,
      address: parsed.data.address || null,
      is_active: parsed.data.is_active,
    })
    .eq("id", parsed.data.id)
    .select("*")
    .single();

  if (error) {
    return { ok: false, error: formatPgError(error, "Failed to update branch.") };
  }

  revalidateAdminPages();
  return { ok: true, data };
}

export async function toggleBranchActiveAction(
  input: unknown
): Promise<ActionResult> {
  const ctx = await assertSuperAdmin();
  if (!ctx.ok) return ctx;

  const parsed = toggleActiveSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }

  const { error } = await ctx.supabase
    .from("branches")
    .update({ is_active: parsed.data.is_active })
    .eq("id", parsed.data.id);

  if (error) {
    return { ok: false, error: formatPgError(error, "Failed to update branch status.") };
  }

  revalidateAdminPages();
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Courses & Modules
// ---------------------------------------------------------------------------
export async function createCourseAction(
  input: unknown
): Promise<ActionResult<Tables<"courses">>> {
  const ctx = await assertSuperAdmin();
  if (!ctx.ok) return ctx;

  const parsed = courseFormSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid course input." };
  }

  const { data, error } = await ctx.supabase
    .from("courses")
    .insert({
      code: parsed.data.code,
      title: parsed.data.title,
      description: parsed.data.description || null,
      is_active: parsed.data.is_active,
    })
    .select("*")
    .single();

  if (error) {
    return { ok: false, error: formatPgError(error, "Failed to create course.") };
  }

  revalidateAdminPages();
  return { ok: true, data };
}

export async function updateCourseAction(
  input: unknown
): Promise<ActionResult<Tables<"courses">>> {
  const ctx = await assertSuperAdmin();
  if (!ctx.ok) return ctx;

  const parsed = updateCourseSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid course input." };
  }

  const { data, error } = await ctx.supabase
    .from("courses")
    .update({
      code: parsed.data.code,
      title: parsed.data.title,
      description: parsed.data.description || null,
      is_active: parsed.data.is_active,
    })
    .eq("id", parsed.data.id)
    .select("*")
    .single();

  if (error) {
    return { ok: false, error: formatPgError(error, "Failed to update course.") };
  }

  revalidateAdminPages();
  return { ok: true, data };
}

export async function toggleCourseActiveAction(
  input: unknown
): Promise<ActionResult> {
  const ctx = await assertSuperAdmin();
  if (!ctx.ok) return ctx;

  const parsed = toggleActiveSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }

  const { error } = await ctx.supabase
    .from("courses")
    .update({ is_active: parsed.data.is_active })
    .eq("id", parsed.data.id);

  if (error) {
    return { ok: false, error: formatPgError(error, "Failed to update course status.") };
  }

  revalidateAdminPages();
  return { ok: true };
}

export async function createModuleAction(
  input: unknown
): Promise<ActionResult<Tables<"course_modules">>> {
  const ctx = await assertSuperAdmin();
  if (!ctx.ok) return ctx;

  const parsed = createModuleSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid module input." };
  }

  const { data: existingModules, error: fetchError } = await ctx.supabase
    .from("course_modules")
    .select("sort_order")
    .eq("course_id", parsed.data.course_id)
    .order("sort_order", { ascending: false })
    .limit(1);

  if (fetchError) {
    return { ok: false, error: fetchError.message };
  }

  const nextSortOrder = (existingModules?.[0]?.sort_order ?? 0) + 1;

  const { data, error } = await ctx.supabase
    .from("course_modules")
    .insert({
      course_id: parsed.data.course_id,
      title: parsed.data.title,
      description: parsed.data.description || null,
      sort_order: nextSortOrder,
      max_practical_score: parsed.data.max_practical_score,
      max_theoretical_score: parsed.data.max_theoretical_score,
    })
    .select("*")
    .single();

  if (error) {
    return { ok: false, error: formatPgError(error, "Failed to add module.") };
  }

  revalidateAdminPages();
  return { ok: true, data };
}

export async function updateModuleAction(
  input: unknown
): Promise<ActionResult<Tables<"course_modules">>> {
  const ctx = await assertSuperAdmin();
  if (!ctx.ok) return ctx;

  const parsed = updateModuleSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid module input." };
  }

  const { data, error } = await ctx.supabase
    .from("course_modules")
    .update({
      title: parsed.data.title,
      description: parsed.data.description || null,
      max_practical_score: parsed.data.max_practical_score,
      max_theoretical_score: parsed.data.max_theoretical_score,
    })
    .eq("id", parsed.data.id)
    .select("*")
    .single();

  if (error) {
    return { ok: false, error: formatPgError(error, "Failed to update module.") };
  }

  revalidateAdminPages();
  return { ok: true, data };
}

export async function deleteModuleAction(
  input: unknown
): Promise<ActionResult> {
  const ctx = await assertSuperAdmin();
  if (!ctx.ok) return ctx;

  const parsed = deleteModuleSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid module ID." };
  }

  const { data: targetModule, error: lookupError } = await ctx.supabase
    .from("course_modules")
    .select("id, course_id")
    .eq("id", parsed.data.id)
    .maybeSingle();

  if (lookupError || !targetModule) {
    return { ok: false, error: lookupError?.message ?? "Module not found." };
  }

  const { error: deleteError } = await ctx.supabase
    .from("course_modules")
    .delete()
    .eq("id", parsed.data.id);

  if (deleteError) {
    return { ok: false, error: formatPgError(deleteError, "Failed to delete module.") };
  }

  // Re-compact remaining sort orders sequentially (1..N) in ascending order
  const { data: remaining, error: remainingError } = await ctx.supabase
    .from("course_modules")
    .select("id, sort_order")
    .eq("course_id", targetModule.course_id)
    .order("sort_order", { ascending: true });

  if (!remainingError && remaining) {
    for (let i = 0; i < remaining.length; i++) {
      const desiredOrder = i + 1;
      if (remaining[i].sort_order !== desiredOrder) {
        const { error: reorderError } = await ctx.supabase
          .from("course_modules")
          .update({ sort_order: desiredOrder })
          .eq("id", remaining[i].id);
        if (reorderError) {
          return { ok: false, error: reorderError.message };
        }
      }
    }
  }

  revalidateAdminPages();
  return { ok: true };
}

export async function moveModuleAction(input: unknown): Promise<ActionResult> {
  const ctx = await assertSuperAdmin();
  if (!ctx.ok) return ctx;

  const parsed = moveModuleSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid move request." };
  }

  const { data: target, error: targetError } = await ctx.supabase
    .from("course_modules")
    .select("id, course_id, sort_order")
    .eq("id", parsed.data.id)
    .maybeSingle();

  if (targetError || !target) {
    return { ok: false, error: targetError?.message ?? "Module not found." };
  }

  const { data: siblings, error: siblingsError } = await ctx.supabase
    .from("course_modules")
    .select("id, sort_order")
    .eq("course_id", target.course_id)
    .order("sort_order", { ascending: true });

  if (siblingsError || !siblings) {
    return { ok: false, error: siblingsError?.message ?? "Failed to load course modules." };
  }

  const currentIndex = siblings.findIndex((m) => m.id === target.id);
  if (currentIndex === -1) {
    return { ok: false, error: "Module not found in course." };
  }

  const neighborIndex =
    parsed.data.direction === "up" ? currentIndex - 1 : currentIndex + 1;

  if (neighborIndex < 0 || neighborIndex >= siblings.length) {
    return { ok: true };
  }

  const neighbor = siblings[neighborIndex];
  const tempOrder = 999999;

  // 3-step swap avoids unique (course_id, sort_order) constraint collisions
  const step1 = await ctx.supabase
    .from("course_modules")
    .update({ sort_order: tempOrder })
    .eq("id", target.id);

  if (step1.error) {
    return { ok: false, error: step1.error.message };
  }

  const step2 = await ctx.supabase
    .from("course_modules")
    .update({ sort_order: target.sort_order })
    .eq("id", neighbor.id);

  if (step2.error) {
    // Best-effort rollback of step 1
    await ctx.supabase
      .from("course_modules")
      .update({ sort_order: target.sort_order })
      .eq("id", target.id);
    return { ok: false, error: step2.error.message };
  }

  const step3 = await ctx.supabase
    .from("course_modules")
    .update({ sort_order: neighbor.sort_order })
    .eq("id", target.id);

  if (step3.error) {
    return { ok: false, error: step3.error.message };
  }

  revalidateAdminPages();
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Cohorts
// ---------------------------------------------------------------------------
export async function createCohortAction(
  input: unknown
): Promise<ActionResult<Tables<"cohorts">>> {
  const ctx = await assertSuperAdmin();
  if (!ctx.ok) return ctx;

  const parsed = cohortFormSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid cohort input." };
  }

  const { data, error } = await ctx.supabase
    .from("cohorts")
    .insert({
      branch_id: parsed.data.branch_id,
      course_id: parsed.data.course_id,
      name: parsed.data.name,
      start_date: parsed.data.start_date,
      end_date: parsed.data.end_date,
      is_feedback_open: parsed.data.is_feedback_open,
      is_active: parsed.data.is_active,
    })
    .select("*")
    .single();

  if (error) {
    return { ok: false, error: formatPgError(error, "Failed to create cohort.") };
  }

  revalidateAdminPages();
  return { ok: true, data };
}

export async function updateCohortAction(
  input: unknown
): Promise<ActionResult<Tables<"cohorts">>> {
  const ctx = await assertSuperAdmin();
  if (!ctx.ok) return ctx;

  const parsed = updateCohortSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid cohort input." };
  }

  const { data, error } = await ctx.supabase
    .from("cohorts")
    .update({
      branch_id: parsed.data.branch_id,
      course_id: parsed.data.course_id,
      name: parsed.data.name,
      start_date: parsed.data.start_date,
      end_date: parsed.data.end_date,
      is_feedback_open: parsed.data.is_feedback_open,
      is_active: parsed.data.is_active,
    })
    .eq("id", parsed.data.id)
    .select("*")
    .single();

  if (error) {
    return { ok: false, error: formatPgError(error, "Failed to update cohort.") };
  }

  revalidateAdminPages();
  return { ok: true, data };
}

export async function toggleCohortFeedbackAction(
  input: unknown
): Promise<ActionResult> {
  const ctx = await assertSuperAdmin();
  if (!ctx.ok) return ctx;

  const parsed = toggleCohortFlagSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }

  const { error } = await ctx.supabase
    .from("cohorts")
    .update({ is_feedback_open: parsed.data.value })
    .eq("id", parsed.data.id);

  if (error) {
    return { ok: false, error: formatPgError(error, "Failed to update feedback state.") };
  }

  revalidateAdminPages();
  return { ok: true };
}

export async function toggleCohortActiveAction(
  input: unknown
): Promise<ActionResult> {
  const ctx = await assertSuperAdmin();
  if (!ctx.ok) return ctx;

  const parsed = toggleCohortFlagSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }

  const { error } = await ctx.supabase
    .from("cohorts")
    .update({ is_active: parsed.data.value })
    .eq("id", parsed.data.id);

  if (error) {
    return { ok: false, error: formatPgError(error, "Failed to update cohort status.") };
  }

  revalidateAdminPages();
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Staff & Trainers
// ---------------------------------------------------------------------------
export async function createStaffAction(
  input: unknown
): Promise<ActionResult<Tables<"profiles">>> {
  const ctx = await assertSuperAdmin();
  if (!ctx.ok) return ctx;

  const parsed = createStaffSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid staff input." };
  }

  const branchId =
    parsed.data.role === "super_admin" ? null : (parsed.data.branch_id ?? null);

  let adminClient: ReturnType<typeof createAdminClient>;
  try {
    adminClient = createAdminClient();
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : "Service role client is not configured.",
    };
  }

  const { data: authData, error: authCreateError } =
    await adminClient.auth.admin.createUser({
      email: parsed.data.email,
      password: parsed.data.password,
      email_confirm: true,
    });

  if (authCreateError || !authData.user) {
    return {
      ok: false,
      error: authCreateError?.message ?? "Failed to create auth user.",
    };
  }

  const { data: profileData, error: profileInsertError } = await adminClient
    .from("profiles")
    .insert({
      id: authData.user.id,
      full_name: parsed.data.full_name,
      email: parsed.data.email,
      phone: parsed.data.phone || null,
      role: parsed.data.role,
      branch_id: branchId,
      is_active: true,
    })
    .select("*")
    .single();

  if (profileInsertError) {
    // Roll back auth user to avoid orphan accounts
    await adminClient.auth.admin.deleteUser(authData.user.id);
    return {
      ok: false,
      error: formatPgError(profileInsertError, "Failed to create staff profile."),
    };
  }

  revalidateAdminPages();
  return { ok: true, data: profileData };
}

export async function updateStaffAction(
  input: unknown
): Promise<ActionResult<Tables<"profiles">>> {
  const ctx = await assertSuperAdmin();
  if (!ctx.ok) return ctx;

  const parsed = updateStaffSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid staff input." };
  }

  if (parsed.data.id === ctx.userId && !parsed.data.is_active) {
    return {
      ok: false,
      error: "You cannot deactivate your own Super Admin account.",
    };
  }

  if (parsed.data.id === ctx.userId && parsed.data.role !== "super_admin") {
    return {
      ok: false,
      error: "You cannot change your own role away from Super Admin.",
    };
  }

  const branchId =
    parsed.data.role === "super_admin" ? null : (parsed.data.branch_id ?? null);

  const { data, error } = await ctx.supabase
    .from("profiles")
    .update({
      full_name: parsed.data.full_name,
      phone: parsed.data.phone || null,
      role: parsed.data.role,
      branch_id: branchId,
      is_active: parsed.data.is_active,
    })
    .eq("id", parsed.data.id)
    .select("*")
    .single();

  if (error) {
    return { ok: false, error: formatPgError(error, "Failed to update staff account.") };
  }

  revalidateAdminPages();
  return { ok: true, data };
}

export async function toggleStaffActiveAction(
  input: unknown
): Promise<ActionResult> {
  const ctx = await assertSuperAdmin();
  if (!ctx.ok) return ctx;

  const parsed = toggleActiveSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }

  if (parsed.data.id === ctx.userId && !parsed.data.is_active) {
    return {
      ok: false,
      error: "You cannot deactivate your own Super Admin account.",
    };
  }

  const { error } = await ctx.supabase
    .from("profiles")
    .update({ is_active: parsed.data.is_active })
    .eq("id", parsed.data.id);

  if (error) {
    return { ok: false, error: formatPgError(error, "Failed to update staff status.") };
  }

  revalidateAdminPages();
  return { ok: true };
}
