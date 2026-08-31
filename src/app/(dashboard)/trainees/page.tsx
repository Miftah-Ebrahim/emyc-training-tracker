import { Suspense } from "react";
import { connection } from "next/server";
import { requireAuth } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { TraineesDirectory } from "@/components/features/trainees/trainees-directory";
import type {
  BranchOption,
  CohortOption,
  TraineeDirectoryItem,
} from "@/components/features/trainees/types";

function unwrapSingle<T>(value: T | T[] | null | undefined): T | null {
  if (!value) return null;
  return Array.isArray(value) ? (value[0] ?? null) : value;
}

async function TraineesPageContent() {
  await connection();
  const profile = await requireAuth();
  const supabase = await createClient();

  const [branchesRes, cohortsRes, traineesRes] = await Promise.all([
    supabase
      .from("branches")
      .select("id, code, name")
      .eq("is_active", true)
      .order("name", { ascending: true }),
    supabase
      .from("cohorts")
      .select("id, branch_id, name, start_date, end_date, course:courses(title)")
      .eq("is_active", true)
      .order("start_date", { ascending: false }),
    supabase
      .from("trainees")
      .select(
        "id, trainee_code, branch_id, full_name, gender, age, phone, email, photo_path, created_at, branch:branches(id, code, name), enrollments(id, status, cohort_id, enrolled_at, created_at, cohort:cohorts(id, name, course:courses(title)))"
      )
      .order("created_at", { ascending: false }),
  ]);

  const branches: BranchOption[] = branchesRes.data ?? [];

  const cohorts: CohortOption[] = (cohortsRes.data ?? []).map((c) => {
    const course = unwrapSingle(c.course);
    return {
      id: c.id,
      branch_id: c.branch_id,
      name: c.name,
      start_date: c.start_date,
      end_date: c.end_date,
      course_title: course?.title ?? "Course",
    };
  });

  const rawTrainees = traineesRes.data ?? [];
  const signedUrls = await Promise.all(
    rawTrainees.map(async (t) => {
      if (!t.photo_path) return null;
      const { data } = await supabase.storage
        .from("trainee-photos")
        .createSignedUrl(t.photo_path, 3600);
      return data?.signedUrl ?? null;
    })
  );

  const trainees: TraineeDirectoryItem[] = rawTrainees.map((t, index) => {
    const branch = unwrapSingle(t.branch);
    const enrollmentsList = [...(t.enrollments ?? [])].sort((a, b) =>
      b.enrolled_at !== a.enrolled_at
        ? b.enrolled_at.localeCompare(a.enrolled_at)
        : b.created_at.localeCompare(a.created_at)
    );

    const activeOrLatest =
      enrollmentsList.find((e) => e.status === "active") ??
      enrollmentsList[0] ??
      null;

    const latestCohort = activeOrLatest
      ? unwrapSingle(activeOrLatest.cohort)
      : null;
    const latestCourse = latestCohort
      ? unwrapSingle(latestCohort.course)
      : null;

    return {
      id: t.id,
      trainee_code: t.trainee_code,
      branch_id: t.branch_id,
      full_name: t.full_name,
      gender: t.gender,
      age: t.age,
      phone: t.phone,
      email: t.email,
      photo_path: t.photo_path,
      signedPhotoUrl: signedUrls[index],
      created_at: t.created_at,
      branch,
      latestEnrollment: activeOrLatest
        ? {
            id: activeOrLatest.id,
            status: activeOrLatest.status,
            cohort_id: activeOrLatest.cohort_id,
            cohort_name: latestCohort?.name ?? "Cohort",
            course_title: latestCourse?.title ?? "Course",
            enrolled_at: activeOrLatest.enrolled_at,
          }
        : null,
      enrolledCohortIds: enrollmentsList.map((e) => e.cohort_id),
    };
  });

  return (
    <TraineesDirectory
      userRole={profile.role}
      userBranch={profile.branch}
      branches={branches}
      cohorts={cohorts}
      trainees={trainees}
    />
  );
}

export default function TraineesPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl text-sm text-muted-foreground">
          Loading trainees...
        </div>
      }
    >
      <TraineesPageContent />
    </Suspense>
  );
}
