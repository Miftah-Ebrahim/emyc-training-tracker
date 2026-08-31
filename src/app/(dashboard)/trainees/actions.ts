"use server";

import { revalidatePath } from "next/cache";
import { requireAuth } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { ActionResult } from "@/lib/types";
import type { Tables } from "@/types/database";
import {
  createTraineeSchema,
  enrollTraineeSchema,
  updateEnrollmentStatusSchema,
  updateTraineePhotoPathSchema,
  updateTraineeSchema,
} from "@/lib/validations/trainees";

function canAccessTraineeBranch(
  role: "super_admin" | "trainer",
  userBranchId: string | null,
  targetBranchId: string
): boolean {
  if (role === "super_admin") return true;
  return Boolean(userBranchId && userBranchId === targetBranchId);
}

export async function createTraineeAction(
  input: unknown
): Promise<ActionResult<Tables<"trainees">>> {
  const profile = await requireAuth();

  const parsed = createTraineeSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid trainee input.",
    };
  }

  let effectiveBranchId: string;
  if (profile.role === "trainer") {
    if (!profile.branch_id) {
      return {
        ok: false,
        error: "Your trainer account is not assigned to a branch.",
      };
    }
    // Always enforce trainer's assigned branch on the server
    effectiveBranchId = profile.branch_id;
  } else {
    if (!parsed.data.branch_id) {
      return { ok: false, error: "Please select a branch." };
    }
    effectiveBranchId = parsed.data.branch_id;
  }

  const supabase = await createClient();

  const initialCohortId = parsed.data.initial_cohort_id || null;
  if (initialCohortId) {
    const { data: cohort, error: cohortError } = await supabase
      .from("cohorts")
      .select("id, branch_id, is_active")
      .eq("id", initialCohortId)
      .maybeSingle();

    if (cohortError || !cohort) {
      return { ok: false, error: "Selected cohort was not found." };
    }
    if (!cohort.is_active) {
      return { ok: false, error: "Selected cohort is not active." };
    }
    if (cohort.branch_id !== effectiveBranchId) {
      return {
        ok: false,
        error: "Selected cohort does not belong to the trainee's branch.",
      };
    }
  }

  const normalizedEmail = parsed.data.email?.trim()
    ? parsed.data.email.trim()
    : null;

  // Insert empty trainee_code so PostgreSQL trg_trainees_auto_code generates EMYC-<BRANCH>-<YY>-<NNNN> atomically
  const { data: trainee, error: insertError } = await supabase
    .from("trainees")
    .insert({
      trainee_code: "",
      branch_id: effectiveBranchId,
      full_name: parsed.data.full_name,
      gender: parsed.data.gender,
      age: parsed.data.age,
      phone: parsed.data.phone,
      email: normalizedEmail,
      created_by: profile.id,
    })
    .select("*")
    .single();

  if (insertError || !trainee) {
    return {
      ok: false,
      error: insertError?.message ?? "Failed to register trainee.",
    };
  }

  if (initialCohortId) {
    const { error: enrollError } = await supabase.from("enrollments").insert({
      trainee_id: trainee.id,
      cohort_id: initialCohortId,
      branch_id: effectiveBranchId,
      status: "active",
    });

    if (enrollError) {
      revalidatePath("/trainees");
      revalidatePath("/");
      return {
        ok: false,
        error: `Trainee ${trainee.trainee_code} was created, but initial cohort enrollment failed: ${enrollError.message}`,
      };
    }
  }

  revalidatePath("/trainees");
  revalidatePath("/");
  return { ok: true, data: trainee };
}

export async function updateTraineeAction(
  input: unknown
): Promise<ActionResult<Tables<"trainees">>> {
  const profile = await requireAuth();

  const parsed = updateTraineeSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid trainee input.",
    };
  }

  const supabase = await createClient();
  const { data: existing, error: fetchError } = await supabase
    .from("trainees")
    .select("id, branch_id")
    .eq("id", parsed.data.id)
    .maybeSingle();

  if (fetchError || !existing) {
    return { ok: false, error: "Trainee not found." };
  }

  if (
    !canAccessTraineeBranch(
      profile.role,
      profile.branch_id,
      existing.branch_id
    )
  ) {
    return { ok: false, error: "Forbidden: branch access denied." };
  }

  const normalizedEmail = parsed.data.email?.trim()
    ? parsed.data.email.trim()
    : null;

  const { data: updated, error: updateError } = await supabase
    .from("trainees")
    .update({
      full_name: parsed.data.full_name,
      gender: parsed.data.gender,
      age: parsed.data.age,
      phone: parsed.data.phone,
      email: normalizedEmail,
    })
    .eq("id", existing.id)
    .select("*")
    .single();

  if (updateError || !updated) {
    return {
      ok: false,
      error: updateError?.message ?? "Failed to update trainee profile.",
    };
  }

  revalidatePath("/trainees");
  revalidatePath(`/trainees/${existing.id}`);
  return { ok: true, data: updated };
}

export async function updateTraineePhotoPathAction(
  input: unknown
): Promise<ActionResult> {
  const profile = await requireAuth();

  const parsed = updateTraineePhotoPathSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid photo path.",
    };
  }

  const supabase = await createClient();
  const { data: existing, error: fetchError } = await supabase
    .from("trainees")
    .select("id, branch_id")
    .eq("id", parsed.data.trainee_id)
    .maybeSingle();

  if (fetchError || !existing) {
    return { ok: false, error: "Trainee not found." };
  }

  if (
    !canAccessTraineeBranch(
      profile.role,
      profile.branch_id,
      existing.branch_id
    )
  ) {
    return { ok: false, error: "Forbidden: branch access denied." };
  }

  const expectedPrefix = `${existing.branch_id}/${existing.id}.`;
  if (!parsed.data.photo_path.startsWith(expectedPrefix)) {
    return {
      ok: false,
      error: "Photo path must match trainee branch and ID.",
    };
  }

  const { error: updateError } = await supabase
    .from("trainees")
    .update({ photo_path: parsed.data.photo_path })
    .eq("id", existing.id);

  if (updateError) {
    return { ok: false, error: updateError.message };
  }

  revalidatePath("/trainees");
  revalidatePath(`/trainees/${existing.id}`);
  return { ok: true };
}

export async function enrollTraineeInCohortAction(
  input: unknown
): Promise<ActionResult<Tables<"enrollments">>> {
  const profile = await requireAuth();

  const parsed = enrollTraineeSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid enrollment input.",
    };
  }

  const supabase = await createClient();

  const [traineeRes, cohortRes] = await Promise.all([
    supabase
      .from("trainees")
      .select("id, branch_id")
      .eq("id", parsed.data.trainee_id)
      .maybeSingle(),
    supabase
      .from("cohorts")
      .select("id, branch_id, is_active")
      .eq("id", parsed.data.cohort_id)
      .maybeSingle(),
  ]);

  if (traineeRes.error || !traineeRes.data) {
    return { ok: false, error: "Trainee not found." };
  }

  if (cohortRes.error || !cohortRes.data) {
    return { ok: false, error: "Cohort not found." };
  }

  const trainee = traineeRes.data;
  const cohort = cohortRes.data;

  if (
    !canAccessTraineeBranch(profile.role, profile.branch_id, trainee.branch_id)
  ) {
    return { ok: false, error: "Forbidden: branch access denied." };
  }

  if (!cohort.is_active) {
    return { ok: false, error: "Only active cohorts can accept enrollments." };
  }

  if (cohort.branch_id !== trainee.branch_id) {
    return {
      ok: false,
      error: "Trainee and cohort must belong to the same branch.",
    };
  }

  const { data: enrollment, error: insertError } = await supabase
    .from("enrollments")
    .insert({
      trainee_id: trainee.id,
      cohort_id: cohort.id,
      branch_id: trainee.branch_id,
      status: "active",
    })
    .select("*")
    .single();

  if (insertError) {
    if (insertError.code === "23505") {
      return {
        ok: false,
        error: "Trainee is already enrolled in this cohort.",
      };
    }
    return { ok: false, error: insertError.message };
  }

  revalidatePath("/trainees");
  revalidatePath(`/trainees/${trainee.id}`);
  revalidatePath("/");
  return { ok: true, data: enrollment };
}

export async function updateEnrollmentStatusAction(
  input: unknown
): Promise<ActionResult<Tables<"enrollments">>> {
  const profile = await requireAuth();

  const parsed = updateEnrollmentStatusSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid status update.",
    };
  }

  const supabase = await createClient();
  const { data: existing, error: fetchError } = await supabase
    .from("enrollments")
    .select("id, trainee_id, branch_id")
    .eq("id", parsed.data.enrollment_id)
    .maybeSingle();

  if (fetchError || !existing) {
    return { ok: false, error: "Enrollment not found." };
  }

  if (
    !canAccessTraineeBranch(
      profile.role,
      profile.branch_id,
      existing.branch_id
    )
  ) {
    return { ok: false, error: "Forbidden: branch access denied." };
  }

  const todayGc = new Date().toISOString().slice(0, 10);
  const completedAt = parsed.data.status === "completed" ? todayGc : null;
  const dropoutReason =
    parsed.data.status === "dropped_out"
      ? parsed.data.dropout_reason?.trim() || null
      : null;

  const { data: updated, error: updateError } = await supabase
    .from("enrollments")
    .update({
      status: parsed.data.status,
      completed_at: completedAt,
      dropout_reason: dropoutReason,
    })
    .eq("id", existing.id)
    .select("*")
    .single();

  if (updateError || !updated) {
    return {
      ok: false,
      error: updateError?.message ?? "Failed to update enrollment status.",
    };
  }

  revalidatePath(`/trainees/${existing.trainee_id}`);
  revalidatePath("/trainees");
  revalidatePath("/");
  return { ok: true, data: updated };
}
