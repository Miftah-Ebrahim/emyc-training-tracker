"use server";

import { revalidatePath } from "next/cache";
import { requireAuth } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { ActionResult } from "@/lib/types";
import { saveBulkAttendanceSchema } from "@/lib/validations/tracking";

export async function saveBulkAttendanceAction(
  input: unknown
): Promise<ActionResult<{ savedCount: number; session_date: string }>> {
  const profile = await requireAuth();

  const parsed = saveBulkAttendanceSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error:
        parsed.error.issues[0]?.message ?? "Invalid attendance submission.",
    };
  }

  const supabase = await createClient();

  const { data: cohort, error: cohortError } = await supabase
    .from("cohorts")
    .select("id, branch_id, is_active")
    .eq("id", parsed.data.cohort_id)
    .maybeSingle();

  if (cohortError || !cohort) {
    return { ok: false, error: "Selected cohort was not found." };
  }

  if (
    profile.role === "trainer" &&
    (!profile.branch_id || cohort.branch_id !== profile.branch_id)
  ) {
    return { ok: false, error: "Forbidden: branch access denied." };
  }

  const { data: cohortEnrollments, error: enrollmentsError } = await supabase
    .from("enrollments")
    .select("id")
    .eq("cohort_id", cohort.id);

  if (enrollmentsError || !cohortEnrollments) {
    return {
      ok: false,
      error: enrollmentsError?.message ?? "Failed to verify cohort enrollments.",
    };
  }

  const validEnrollmentIds = new Set(cohortEnrollments.map((e) => e.id));
  const seenIds = new Set<string>();

  for (const record of parsed.data.records) {
    if (!validEnrollmentIds.has(record.enrollment_id)) {
      return {
        ok: false,
        error: "One or more enrollments do not belong to the selected cohort.",
      };
    }
    if (seenIds.has(record.enrollment_id)) {
      return {
        ok: false,
        error: "Duplicate trainee enrollment in attendance submission.",
      };
    }
    seenIds.add(record.enrollment_id);
  }

  const rows = parsed.data.records.map((r) => ({
    enrollment_id: r.enrollment_id,
    cohort_id: cohort.id,
    branch_id: cohort.branch_id,
    session_date: parsed.data.session_date,
    status: r.status,
    notes: r.notes?.trim() ? r.notes.trim() : null,
    recorded_by: profile.id,
  }));

  const { error: upsertError } = await supabase
    .from("attendance_records")
    .upsert(rows, { onConflict: "enrollment_id,session_date" });

  if (upsertError) {
    return { ok: false, error: upsertError.message };
  }

  revalidatePath("/attendance");
  revalidatePath("/trainees");
  revalidatePath("/");

  return {
    ok: true,
    data: {
      savedCount: rows.length,
      session_date: parsed.data.session_date,
    },
  };
}
