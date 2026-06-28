"use server";

import { revalidatePath } from "next/cache";
import { requireAuth } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { ActionResult } from "@/lib/types";
import {
  markEnrollmentCompletedSchema,
  saveEnrollmentProgressSchema,
} from "@/lib/validations/tracking";

function unwrapSingle<T>(value: T | T[] | null | undefined): T | null {
  if (!value) return null;
  return Array.isArray(value) ? (value[0] ?? null) : value;
}

export async function saveEnrollmentProgressAction(
  input: unknown
): Promise<ActionResult> {
  const profile = await requireAuth();

  const parsed = saveEnrollmentProgressSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid progress payload.",
    };
  }

  const supabase = await createClient();

  const { data: enrollment, error: enrollmentError } = await supabase
    .from("enrollments")
    .select("id, trainee_id, cohort_id, branch_id, cohort:cohorts(id, course_id)")
    .eq("id", parsed.data.enrollment_id)
    .maybeSingle();

  if (enrollmentError || !enrollment) {
    return { ok: false, error: "Enrollment not found." };
  }

  if (
    profile.role === "trainer" &&
    (!profile.branch_id || enrollment.branch_id !== profile.branch_id)
  ) {
    return { ok: false, error: "Forbidden: branch access denied." };
  }

  const cohort = unwrapSingle(enrollment.cohort);
  if (!cohort) {
    return { ok: false, error: "Cohort not found for enrollment." };
  }

  const [modulesRes, existingProgressRes] = await Promise.all([
    supabase
      .from("course_modules")
      .select("id, title, max_practical_score, max_theoretical_score")
      .eq("course_id", cohort.course_id),
    supabase
      .from("module_progress")
      .select("module_id, is_completed, completed_at")
      .eq("enrollment_id", enrollment.id),
  ]);

  if (modulesRes.error || !modulesRes.data) {
    return {
      ok: false,
      error: modulesRes.error?.message ?? "Failed to load course modules.",
    };
  }

  const courseModuleMap = new Map(modulesRes.data.map((m) => [m.id, m]));
  const existingProgressMap = new Map(
    (existingProgressRes.data ?? []).map((p) => [p.module_id, p])
  );

  const seenModules = new Set<string>();
  const nowIso = new Date().toISOString();

  for (const item of parsed.data.modules) {
    const courseMod = courseModuleMap.get(item.module_id);
    if (!courseMod) {
      return {
        ok: false,
        error: "One or more modules do not belong to this enrollment's course.",
      };
    }
    if (seenModules.has(item.module_id)) {
      return {
        ok: false,
        error: "Duplicate module entry in progress payload.",
      };
    }
    seenModules.add(item.module_id);

    const maxPractical = Number(courseMod.max_practical_score);
    const maxTheoretical = Number(courseMod.max_theoretical_score);

    if (
      item.practical_score !== null &&
      (item.practical_score < 0 || item.practical_score > maxPractical)
    ) {
      return {
        ok: false,
        error: `Practical score for "${courseMod.title}" must be between 0 and ${maxPractical}.`,
      };
    }

    if (
      item.theoretical_score !== null &&
      (item.theoretical_score < 0 || item.theoretical_score > maxTheoretical)
    ) {
      return {
        ok: false,
        error: `Theoretical score for "${courseMod.title}" must be between 0 and ${maxTheoretical}.`,
      };
    }
  }

  const rows = parsed.data.modules.map((item) => {
    const existing = existingProgressMap.get(item.module_id);
    const completedAt = item.is_completed
      ? existing?.is_completed && existing.completed_at
        ? existing.completed_at
        : nowIso
      : null;

    return {
      enrollment_id: enrollment.id,
      module_id: item.module_id,
      branch_id: enrollment.branch_id,
      is_completed: item.is_completed,
      completed_at: completedAt,
      practical_score: item.practical_score,
      theoretical_score: item.theoretical_score,
      updated_by: profile.id,
    };
  });

  const { error: upsertError } = await supabase
    .from("module_progress")
    .upsert(rows, { onConflict: "enrollment_id,module_id" });

  if (upsertError) {
    return { ok: false, error: upsertError.message };
  }

  revalidatePath("/progress");
  revalidatePath("/trainees");
  revalidatePath(`/trainees/${enrollment.trainee_id}`);
  revalidatePath("/");

  return { ok: true };
}

export async function markEnrollmentCompletedAction(
  input: unknown
): Promise<ActionResult> {
  const profile = await requireAuth();

  const parsed = markEnrollmentCompletedSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid enrollment ID.",
    };
  }

  const supabase = await createClient();
  const { data: enrollment, error: fetchError } = await supabase
    .from("enrollments")
    .select("id, trainee_id, branch_id")
    .eq("id", parsed.data.enrollment_id)
    .maybeSingle();

  if (fetchError || !enrollment) {
    return { ok: false, error: "Enrollment not found." };
  }

  if (
    profile.role === "trainer" &&
    (!profile.branch_id || enrollment.branch_id !== profile.branch_id)
  ) {
    return { ok: false, error: "Forbidden: branch access denied." };
  }

  const todayGc = new Date().toISOString().slice(0, 10);

  const { error: updateError } = await supabase
    .from("enrollments")
    .update({
      status: "completed",
      completed_at: todayGc,
      dropout_reason: null,
    })
    .eq("id", enrollment.id);

  if (updateError) {
    return { ok: false, error: updateError.message };
  }

  revalidatePath("/progress");
  revalidatePath("/trainees");
  revalidatePath(`/trainees/${enrollment.trainee_id}`);
  revalidatePath("/");

  return { ok: true };
}
