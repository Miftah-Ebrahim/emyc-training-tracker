"use server";

import { revalidatePath } from "next/cache";
import { requireAuth, requireSuperAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { ActionResult } from "@/lib/types";
import type { Tables } from "@/types/database";
import {
  createTrainerFeedbackSchema,
  deleteTraineeFeedbackSchema,
  deleteTrainerFeedbackSchema,
} from "@/lib/validations/feedback";

function unwrapSingle<T>(value: T | T[] | null | undefined): T | null {
  if (!value) return null;
  return Array.isArray(value) ? (value[0] ?? null) : value;
}

export async function createTrainerFeedbackAction(
  input: unknown
): Promise<ActionResult<Tables<"trainer_feedback">>> {
  const profile = await requireAuth();

  const parsed = createTrainerFeedbackSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid trainer note input.",
    };
  }

  const supabase = await createClient();

  const { data: enrollment, error: enrollmentError } = await supabase
    .from("enrollments")
    .select("id, trainee_id, branch_id, cohort:cohorts(course_id)")
    .eq("id", parsed.data.enrollment_id)
    .maybeSingle();

  if (enrollmentError || !enrollment) {
    return { ok: false, error: "Selected trainee enrollment was not found." };
  }

  if (
    profile.role === "trainer" &&
    (!profile.branch_id || enrollment.branch_id !== profile.branch_id)
  ) {
    return { ok: false, error: "Forbidden: branch access denied." };
  }

  const moduleId = parsed.data.module_id || null;
  if (moduleId) {
    const cohort = unwrapSingle(enrollment.cohort);
    if (!cohort) {
      return { ok: false, error: "Cohort not found for enrollment." };
    }

    const { data: mod, error: modError } = await supabase
      .from("course_modules")
      .select("id")
      .eq("id", moduleId)
      .eq("course_id", cohort.course_id)
      .maybeSingle();

    if (modError || !mod) {
      return {
        ok: false,
        error: "Selected module does not belong to this enrollment's course.",
      };
    }
  }

  const { data: created, error: insertError } = await supabase
    .from("trainer_feedback")
    .insert({
      enrollment_id: enrollment.id,
      module_id: moduleId,
      branch_id: enrollment.branch_id,
      trainer_id: profile.id,
      period_label: parsed.data.period_label,
      strengths: parsed.data.strengths,
      areas_for_improvement: parsed.data.areas_for_improvement,
      conduct_notes: parsed.data.conduct_notes?.trim() || null,
    })
    .select("*")
    .single();

  if (insertError || !created) {
    return {
      ok: false,
      error: insertError?.message ?? "Failed to save trainer feedback.",
    };
  }

  revalidatePath("/feedback");
  revalidatePath(`/trainees/${enrollment.trainee_id}`);

  return { ok: true, data: created };
}

export async function deleteTrainerFeedbackAction(
  input: unknown
): Promise<ActionResult> {
  const profile = await requireAuth();

  const parsed = deleteTrainerFeedbackSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid note ID.",
    };
  }

  const supabase = await createClient();

  const { data: existing, error: fetchError } = await supabase
    .from("trainer_feedback")
    .select("id, branch_id, enrollment:enrollments(trainee_id)")
    .eq("id", parsed.data.id)
    .maybeSingle();

  if (fetchError || !existing) {
    return { ok: false, error: "Trainer note not found." };
  }

  if (
    profile.role === "trainer" &&
    (!profile.branch_id || existing.branch_id !== profile.branch_id)
  ) {
    return { ok: false, error: "Forbidden: branch access denied." };
  }

  const { error: deleteError } = await supabase
    .from("trainer_feedback")
    .delete()
    .eq("id", existing.id);

  if (deleteError) {
    return { ok: false, error: deleteError.message };
  }

  const enrollment = unwrapSingle(existing.enrollment);
  revalidatePath("/feedback");
  if (enrollment?.trainee_id) {
    revalidatePath(`/trainees/${enrollment.trainee_id}`);
  }

  return { ok: true };
}

export async function deleteTraineeFeedbackAction(
  input: unknown
): Promise<ActionResult> {
  await requireSuperAdmin();

  const parsed = deleteTraineeFeedbackSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid feedback ID.",
    };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("trainee_feedback")
    .delete()
    .eq("id", parsed.data.id);

  if (error) {
    return { ok: false, error: error.message };
  }

  revalidatePath("/feedback");
  return { ok: true };
}
