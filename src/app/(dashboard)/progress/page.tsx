import { Suspense } from "react";
import { connection } from "next/server";
import { requireAuth } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { ProgressWorkspace } from "@/components/features/progress/progress-workspace";
import type {
  EnrollmentProgressRow,
  ModuleProgressEntry,
  ProgressBranchOption,
  ProgressCohortOption,
} from "@/components/features/progress/types";

function unwrapSingle<T>(value: T | T[] | null | undefined): T | null {
  if (!value) return null;
  return Array.isArray(value) ? (value[0] ?? null) : value;
}

function roundOneDecimal(values: number[]): number | null {
  if (values.length === 0) return null;
  const sum = values.reduce((acc, v) => acc + v, 0);
  return Math.round((sum / values.length) * 10) / 10;
}

async function ProgressPageContent({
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
        "id, branch_id, name, start_date, branch:branches(id, code, name), course:courses(id, title, course_modules(id, sort_order, title, max_practical_score, max_theoretical_score))"
      )
      .eq("is_active", true)
      .order("start_date", { ascending: false }),
  ]);

  const branches: ProgressBranchOption[] = branchesRes.data ?? [];

  const cohorts: ProgressCohortOption[] = (cohortsRes.data ?? []).map((c) => {
    const branch = unwrapSingle(c.branch);
    const course = unwrapSingle(c.course);
    const rawModules = course?.course_modules ?? [];

    return {
      id: c.id,
      branch_id: c.branch_id,
      branch_code: branch?.code ?? "—",
      branch_name: branch?.name ?? "Branch",
      course_id: course?.id ?? "",
      course_title: course?.title ?? "Course",
      name: c.name,
      modules: [...rawModules]
        .sort((a, b) => a.sort_order - b.sort_order)
        .map((m) => ({
          id: m.id,
          sort_order: m.sort_order,
          title: m.title,
          max_practical_score: Number(m.max_practical_score),
          max_theoretical_score: Number(m.max_theoretical_score),
        })),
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
    scopedCohorts[0] ??
    null;

  const selectedCohortId = selectedCohort?.id ?? "";
  let enrollments: EnrollmentProgressRow[] = [];

  if (selectedCohort) {
    const { data: rawEnrollments } = await supabase
      .from("enrollments")
      .select("id, status, trainee:trainees(id, full_name, trainee_code)")
      .eq("cohort_id", selectedCohort.id);

    const enrollmentIds = (rawEnrollments ?? []).map((e) => e.id);

    const { data: rawProgress } =
      enrollmentIds.length > 0
        ? await supabase
            .from("module_progress")
            .select(
              "enrollment_id, module_id, is_completed, completed_at, practical_score, theoretical_score"
            )
            .in("enrollment_id", enrollmentIds)
        : { data: [] };

    const progressByEnrollment = new Map<
      string,
      Record<string, ModuleProgressEntry>
    >();

    for (const p of rawProgress ?? []) {
      let bucket = progressByEnrollment.get(p.enrollment_id);
      if (!bucket) {
        bucket = {};
        progressByEnrollment.set(p.enrollment_id, bucket);
      }
      bucket[p.module_id] = {
        module_id: p.module_id,
        is_completed: p.is_completed,
        completed_at: p.completed_at,
        practical_score:
          p.practical_score !== null ? Number(p.practical_score) : null,
        theoretical_score:
          p.theoretical_score !== null ? Number(p.theoretical_score) : null,
      };
    }

    const totalModules = selectedCohort.modules.length;

    enrollments = (rawEnrollments ?? [])
      .map((e) => {
        const trainee = unwrapSingle(e.trainee);
        const modMap = progressByEnrollment.get(e.id) ?? {};

        let completedCount = 0;
        const practicalScores: number[] = [];
        const theoreticalScores: number[] = [];

        for (const mod of selectedCohort.modules) {
          const entry = modMap[mod.id];
          if (!entry) continue;
          if (entry.is_completed) completedCount += 1;
          if (entry.practical_score !== null) {
            practicalScores.push(entry.practical_score);
          }
          if (entry.theoretical_score !== null) {
            theoreticalScores.push(entry.theoretical_score);
          }
        }

        const progressPercent =
          totalModules === 0
            ? 0
            : Math.round((completedCount / totalModules) * 1000) / 10;

        return {
          enrollment_id: e.id,
          trainee_id: trainee?.id ?? "",
          trainee_code: trainee?.trainee_code ?? "",
          full_name: trainee?.full_name ?? "Trainee",
          status: e.status,
          completed_modules: completedCount,
          total_modules: totalModules,
          progress_percent: progressPercent,
          avg_practical_score: roundOneDecimal(practicalScores),
          avg_theoretical_score: roundOneDecimal(theoreticalScores),
          modules: modMap,
        };
      })
      .sort((a, b) => a.full_name.localeCompare(b.full_name));
  }

  return (
    <ProgressWorkspace
      userRole={profile.role}
      branches={branches}
      cohorts={cohorts}
      selectedBranchId={selectedBranchId}
      selectedCohortId={selectedCohortId}
      enrollments={enrollments}
    />
  );
}

export default function ProgressPage({
  searchParams,
}: {
  searchParams: Promise<{ branch?: string; cohort?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl text-sm text-muted-foreground">
          Loading module progress...
        </div>
      }
    >
      <ProgressPageContent searchParams={searchParams} />
    </Suspense>
  );
}
