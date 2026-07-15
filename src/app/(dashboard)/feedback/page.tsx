import { Suspense } from "react";
import { connection } from "next/server";
import { requireAuth } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { FeedbackWorkspace } from "@/components/features/feedback/feedback-workspace";
import type {
  FeedbackBranchOption,
  FeedbackCohortOption,
  FeedbackEnrollmentOption,
  TraineeFeedbackItem,
  TrainerFeedbackItem,
} from "@/components/features/feedback/types";

function unwrapSingle<T>(value: T | T[] | null | undefined): T | null {
  if (!value) return null;
  return Array.isArray(value) ? (value[0] ?? null) : value;
}

async function FeedbackPageContent({
  searchParams,
}: {
  searchParams: Promise<{ branch?: string; cohort?: string }>;
}) {
  await connection();
  const profile = await requireAuth();
  const params = await searchParams;
  const supabase = await createClient();

  const [branchesRes, cohortsRes] = await Promise.all([
    supabase
      .from("branches")
      .select("id, code, name")
      .eq("is_active", true)
      .order("name", { ascending: true }),
    supabase
      .from("cohorts")
      .select(
        "id, branch_id, name, start_date, end_date, feedback_token, is_feedback_open, is_active, branch:branches(id, code, name), course:courses(id, title, course_modules(id, sort_order, title))"
      )
      .order("start_date", { ascending: false }),
  ]);

  const branches: FeedbackBranchOption[] = branchesRes.data ?? [];

  const cohorts: FeedbackCohortOption[] = (cohortsRes.data ?? []).map((c) => {
    const branch = unwrapSingle(c.branch);
    const course = unwrapSingle(c.course);
    const modules = [...(course?.course_modules ?? [])]
      .sort((a, b) => a.sort_order - b.sort_order)
      .map((m) => ({
        id: m.id,
        sort_order: m.sort_order,
        title: m.title,
      }));

    return {
      id: c.id,
      branch_id: c.branch_id,
      branch_code: branch?.code ?? "—",
      branch_name: branch?.name ?? "Branch",
      course_title: course?.title ?? "Course",
      name: c.name,
      start_date: c.start_date,
      end_date: c.end_date,
      feedback_token: c.feedback_token,
      is_feedback_open: c.is_feedback_open,
      is_active: c.is_active,
      modules,
    };
  });

  const selectedBranchId =
    profile.role === "super_admin" &&
    params.branch &&
    branches.some((b) => b.id === params.branch)
      ? params.branch
      : "all";

  const scopedCohorts =
    selectedBranchId === "all"
      ? cohorts
      : cohorts.filter((c) => c.branch_id === selectedBranchId);

  const selectedCohort =
    (params.cohort
      ? scopedCohorts.find((c) => c.id === params.cohort)
      : undefined) ??
    scopedCohorts.find((c) => c.is_active) ??
    scopedCohorts[0] ??
    null;

  const selectedCohortId = selectedCohort?.id ?? "";

  let enrollments: FeedbackEnrollmentOption[] = [];
  let trainerNotes: TrainerFeedbackItem[] = [];
  let traineeSubmissions: TraineeFeedbackItem[] = [];

  if (selectedCohort) {
    const [enrollmentsRes, traineeFeedbackRes] = await Promise.all([
      supabase
        .from("enrollments")
        .select("id, status, trainee:trainees(id, full_name, trainee_code)")
        .eq("cohort_id", selectedCohort.id),
      supabase
        .from("trainee_feedback")
        .select(
          "id, cohort_id, is_anonymous, trainee_code_optional, trainer_rating, venue_rating, overall_rating, comments, challenges, submitted_at"
        )
        .eq("cohort_id", selectedCohort.id)
        .order("submitted_at", { ascending: false }),
    ]);

    const enrollmentMetaMap = new Map<
      string,
      { trainee_id: string; trainee_name: string; trainee_code: string }
    >();

    enrollments = (enrollmentsRes.data ?? [])
      .map((e) => {
        const trainee = unwrapSingle(e.trainee);
        const tId = trainee?.id ?? "";
        const tName = trainee?.full_name ?? "Trainee";
        const tCode = trainee?.trainee_code ?? "";
        enrollmentMetaMap.set(e.id, {
          trainee_id: tId,
          trainee_name: tName,
          trainee_code: tCode,
        });
        return {
          enrollment_id: e.id,
          trainee_id: tId,
          trainee_name: tName,
          trainee_code: tCode,
          course_title: selectedCohort.course_title,
          cohort_name: selectedCohort.name,
          status: e.status,
        };
      })
      .sort((a, b) => a.trainee_name.localeCompare(b.trainee_name));

    const enrollmentIds = enrollments.map((e) => e.enrollment_id);
    if (enrollmentIds.length > 0) {
      const { data: rawNotes } = await supabase
        .from("trainer_feedback")
        .select(
          "id, enrollment_id, module_id, period_label, strengths, areas_for_improvement, conduct_notes, created_at, module:course_modules(id, sort_order, title), trainer:profiles(full_name)"
        )
        .in("enrollment_id", enrollmentIds)
        .order("created_at", { ascending: false });

      trainerNotes = (rawNotes ?? []).map((n) => {
        const meta = enrollmentMetaMap.get(n.enrollment_id);
        const mod = unwrapSingle(n.module);
        const trainer = unwrapSingle(n.trainer);
        return {
          id: n.id,
          enrollment_id: n.enrollment_id,
          trainee_id: meta?.trainee_id ?? "",
          trainee_name: meta?.trainee_name ?? "Trainee",
          trainee_code: meta?.trainee_code ?? "",
          cohort_name: selectedCohort.name,
          course_title: selectedCohort.course_title,
          module_id: n.module_id,
          module_label: mod ? `M${mod.sort_order}: ${mod.title}` : null,
          period_label: n.period_label,
          strengths: n.strengths,
          areas_for_improvement: n.areas_for_improvement,
          conduct_notes: n.conduct_notes,
          trainer_name: trainer?.full_name ?? null,
          created_at: n.created_at,
        };
      });
    }

    traineeSubmissions = traineeFeedbackRes.data ?? [];
  }

  return (
    <FeedbackWorkspace
      userRole={profile.role}
      branches={branches}
      cohorts={cohorts}
      selectedBranchId={selectedBranchId}
      selectedCohortId={selectedCohortId}
      enrollments={enrollments}
      trainerNotes={trainerNotes}
      traineeSubmissions={traineeSubmissions}
    />
  );
}

export default function FeedbackPage({
  searchParams,
}: {
  searchParams: Promise<{ branch?: string; cohort?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl text-sm text-muted-foreground">
          Loading feedback workspace...
        </div>
      }
    >
      <FeedbackPageContent searchParams={searchParams} />
    </Suspense>
  );
}
