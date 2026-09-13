import { Suspense } from "react";
import { connection } from "next/server";
import { requireAuth } from "@/lib/auth";
import {
  fetchReportSummaryRows,
  normalizeReportFilters,
} from "@/lib/reports";
import { createClient } from "@/lib/supabase/server";
import { ReportsWorkspace } from "@/components/features/reports/reports-workspace";
import type {
  ReportBranchOption,
  ReportCohortOption,
  ReportCourseOption,
} from "@/components/features/reports/types";

function unwrapSingle<T>(value: T | T[] | null | undefined): T | null {
  if (!value) return null;
  return Array.isArray(value) ? (value[0] ?? null) : value;
}

async function ReportsPageContent({
  searchParams,
}: {
  searchParams: Promise<{
    branch?: string;
    course?: string;
    cohort?: string;
    status?: string;
    q?: string;
  }>;
}) {
  await connection();
  const profile = await requireAuth();
  const params = await searchParams;
  const supabase = await createClient();

  const filters = normalizeReportFilters(profile, params);
  const generatedDateGc = new Date().toISOString().slice(0, 10);

  const [branchesRes, coursesRes, cohortsRes, rows] = await Promise.all([
    supabase
      .from("branches")
      .select("id, code, name")
      .eq("is_active", true)
      .order("name", { ascending: true }),
    supabase
      .from("courses")
      .select("id, code, title")
      .eq("is_active", true)
      .order("title", { ascending: true }),
    supabase
      .from("cohorts")
      .select(
        "id, branch_id, course_id, name, start_date, branch:branches(code), course:courses(title)"
      )
      .order("start_date", { ascending: false }),
    fetchReportSummaryRows(supabase, filters),
  ]);

  const branches: ReportBranchOption[] = branchesRes.data ?? [];
  const courses: ReportCourseOption[] = coursesRes.data ?? [];
  const cohorts: ReportCohortOption[] = (cohortsRes.data ?? []).map((c) => {
    const branch = unwrapSingle(c.branch);
    const course = unwrapSingle(c.course);
    return {
      id: c.id,
      branch_id: c.branch_id,
      course_id: c.course_id,
      branch_code: branch?.code ?? "—",
      course_title: course?.title ?? "Course",
      name: c.name,
    };
  });

  return (
    <ReportsWorkspace
      userRole={profile.role}
      branches={branches}
      courses={courses}
      cohorts={cohorts}
      filters={filters}
      rows={rows}
      generatedDateGc={generatedDateGc}
    />
  );
}

export default function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<{
    branch?: string;
    course?: string;
    cohort?: string;
    status?: string;
    q?: string;
  }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl text-sm text-muted-foreground">
          Loading reports &amp; exports...
        </div>
      }
    >
      <ReportsPageContent searchParams={searchParams} />
    </Suspense>
  );
}
