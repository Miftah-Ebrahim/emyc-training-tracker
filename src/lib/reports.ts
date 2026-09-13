import { z } from "zod";
import type { UserProfile } from "@/lib/auth";
import type { createClient } from "@/lib/supabase/server";
import type { EnrollmentStatus, Views } from "@/types/database";

const uuidSchema = z.string().uuid();

export type EnrollmentSummaryRow = Views<"v_enrollment_summary">;

export interface ReportFilters {
  branchId: string;
  courseId: string;
  cohortId: string;
  status: "all" | EnrollmentStatus;
  q: string;
}

export function normalizeReportFilters(
  profile: UserProfile,
  raw: {
    branch?: string | null;
    course?: string | null;
    cohort?: string | null;
    status?: string | null;
    q?: string | null;
  }
): ReportFilters {
  let branchId = "all";
  if (profile.role === "trainer") {
    branchId = profile.branch_id ?? "__unassigned__";
  } else if (raw.branch && uuidSchema.safeParse(raw.branch).success) {
    branchId = raw.branch;
  }

  const courseId =
    raw.course && uuidSchema.safeParse(raw.course).success
      ? raw.course
      : "all";

  const cohortId =
    raw.cohort && uuidSchema.safeParse(raw.cohort).success
      ? raw.cohort
      : "all";

  const status: "all" | EnrollmentStatus =
    raw.status === "active" ||
    raw.status === "completed" ||
    raw.status === "dropped_out"
      ? raw.status
      : "all";

  const q = (raw.q ?? "").trim();

  return { branchId, courseId, cohortId, status, q };
}

export async function fetchReportSummaryRows(
  supabase: Awaited<ReturnType<typeof createClient>>,
  filters: ReportFilters
): Promise<EnrollmentSummaryRow[]> {
  if (filters.branchId === "__unassigned__") {
    return [];
  }

  let query = supabase
    .from("v_enrollment_summary")
    .select("*")
    .order("trainee_name", { ascending: true });

  if (filters.branchId !== "all") {
    query = query.eq("branch_id", filters.branchId);
  }
  if (filters.courseId !== "all") {
    query = query.eq("course_id", filters.courseId);
  }
  if (filters.cohortId !== "all") {
    query = query.eq("cohort_id", filters.cohortId);
  }
  if (filters.status !== "all") {
    query = query.eq("status", filters.status);
  }

  const { data, error } = await query;
  if (error || !data) {
    return [];
  }

  if (!filters.q) {
    return data;
  }

  const qLower = filters.q.toLowerCase();
  return data.filter(
    (row) =>
      row.trainee_name.toLowerCase().includes(qLower) ||
      row.trainee_code.toLowerCase().includes(qLower)
  );
}
