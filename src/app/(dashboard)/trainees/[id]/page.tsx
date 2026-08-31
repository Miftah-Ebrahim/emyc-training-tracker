import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { TraineeProfileView } from "@/components/features/trainees/trainee-profile-view";
import type {
  CohortOption,
  EnrollmentSummaryItem,
  TraineeDetailData,
} from "@/components/features/trainees/types";

const uuidSchema = z.string().uuid();

function unwrapSingle<T>(value: T | T[] | null | undefined): T | null {
  if (!value) return null;
  return Array.isArray(value) ? (value[0] ?? null) : value;
}

async function TraineeDetailContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await connection();
  const profile = await requireAuth();
  const { id } = await params;

  if (!uuidSchema.safeParse(id).success) {
    notFound();
  }

  const supabase = await createClient();

  const { data: trainee, error } = await supabase
    .from("trainees")
    .select(
      "id, trainee_code, branch_id, full_name, gender, age, phone, email, photo_path, created_at, branch:branches(id, code, name), enrollments(id, cohort_id, status, enrolled_at, completed_at, dropout_reason, created_at, cohort:cohorts(id, name, start_date, end_date, course:courses(id, title)))"
    )
    .eq("id", id)
    .maybeSingle();

  if (error || !trainee) {
    notFound();
  }

  if (
    profile.role === "trainer" &&
    (!profile.branch_id || trainee.branch_id !== profile.branch_id)
  ) {
    notFound();
  }

  const [cohortsRes, signedPhotoRes] = await Promise.all([
    supabase
      .from("cohorts")
      .select("id, branch_id, name, start_date, end_date, course:courses(title)")
      .eq("branch_id", trainee.branch_id)
      .eq("is_active", true)
      .order("start_date", { ascending: false }),
    trainee.photo_path
      ? supabase.storage
          .from("trainee-photos")
          .createSignedUrl(trainee.photo_path, 3600)
      : Promise.resolve({ data: null }),
  ]);

  const enrollments: EnrollmentSummaryItem[] = [...(trainee.enrollments ?? [])]
    .sort((a, b) =>
      b.enrolled_at !== a.enrolled_at
        ? b.enrolled_at.localeCompare(a.enrolled_at)
        : b.created_at.localeCompare(a.created_at)
    )
    .map((e) => {
      const cohort = unwrapSingle(e.cohort);
      const course = cohort ? unwrapSingle(cohort.course) : null;
      return {
        id: e.id,
        cohort_id: e.cohort_id,
        status: e.status,
        enrolled_at: e.enrolled_at,
        completed_at: e.completed_at,
        dropout_reason: e.dropout_reason,
        cohort_name: cohort?.name ?? "Cohort",
        start_date: cohort?.start_date ?? "",
        end_date: cohort?.end_date ?? "",
        course_title: course?.title ?? "Course",
      };
    });

  const detailData: TraineeDetailData = {
    id: trainee.id,
    trainee_code: trainee.trainee_code,
    branch_id: trainee.branch_id,
    full_name: trainee.full_name,
    gender: trainee.gender,
    age: trainee.age,
    phone: trainee.phone,
    email: trainee.email,
    photo_path: trainee.photo_path,
    signedPhotoUrl: signedPhotoRes.data?.signedUrl ?? null,
    created_at: trainee.created_at,
    branch: unwrapSingle(trainee.branch),
    enrollments,
  };

  const availableCohorts: CohortOption[] = (cohortsRes.data ?? []).map((c) => {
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

  return (
    <TraineeProfileView
      trainee={detailData}
      availableCohorts={availableCohorts}
    />
  );
}

export default function TraineeDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-5xl text-sm text-muted-foreground">
          Loading trainee profile...
        </div>
      }
    >
      <TraineeDetailContent params={params} />
    </Suspense>
  );
}
