import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type {
  FeedbackModuleOption,
  TrainerFeedbackItem,
} from "@/components/features/feedback/types";
import { TraineeProfileView } from "@/components/features/trainees/trainee-profile-view";
import type {
  CohortOption,
  EnrollmentSummaryItem,
  TraineeAttendanceHistoryItem,
  TraineeDetailData,
  TraineeEnrollmentProgress,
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
      "id, trainee_code, branch_id, full_name, gender, age, phone, email, photo_path, created_at, branch:branches(id, code, name), enrollments(id, cohort_id, status, enrolled_at, completed_at, dropout_reason, created_at, cohort:cohorts(id, name, start_date, end_date, course:courses(id, title, course_modules(id, sort_order, title, max_practical_score, max_theoretical_score))))"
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

  const sortedRawEnrollments = [...(trainee.enrollments ?? [])].sort((a, b) =>
    b.enrolled_at !== a.enrolled_at
      ? b.enrolled_at.localeCompare(a.enrolled_at)
      : b.created_at.localeCompare(a.created_at)
  );
  const enrollmentIds = sortedRawEnrollments.map((e) => e.id);

  const [cohortsRes, signedPhotoRes, attendanceRes, progressRes, notesRes] =
    await Promise.all([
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
      enrollmentIds.length > 0
        ? supabase
            .from("attendance_records")
            .select("id, enrollment_id, session_date, status, notes")
            .in("enrollment_id", enrollmentIds)
            .order("session_date", { ascending: false })
        : Promise.resolve({ data: [] }),
      enrollmentIds.length > 0
        ? supabase
            .from("module_progress")
            .select(
              "enrollment_id, module_id, is_completed, practical_score, theoretical_score"
            )
            .in("enrollment_id", enrollmentIds)
        : Promise.resolve({ data: [] }),
      enrollmentIds.length > 0
        ? supabase
            .from("trainer_feedback")
            .select(
              "id, enrollment_id, module_id, period_label, strengths, areas_for_improvement, conduct_notes, created_at, module:course_modules(id, sort_order, title), trainer:profiles(full_name)"
            )
            .in("enrollment_id", enrollmentIds)
            .order("created_at", { ascending: false })
        : Promise.resolve({ data: [] }),
    ]);

  const enrollmentMetaMap = new Map<
    string,
    { cohort_name: string; course_title: string }
  >();
  const modulesByEnrollment: Record<string, FeedbackModuleOption[]> = {};

  const enrollments: EnrollmentSummaryItem[] = sortedRawEnrollments.map((e) => {
    const cohort = unwrapSingle(e.cohort);
    const course = cohort ? unwrapSingle(cohort.course) : null;
    const cohortName = cohort?.name ?? "Cohort";
    const courseTitle = course?.title ?? "Course";

    enrollmentMetaMap.set(e.id, {
      cohort_name: cohortName,
      course_title: courseTitle,
    });

    modulesByEnrollment[e.id] = [...(course?.course_modules ?? [])]
      .sort((a, b) => a.sort_order - b.sort_order)
      .map((m) => ({
        id: m.id,
        sort_order: m.sort_order,
        title: m.title,
      }));

    return {
      id: e.id,
      cohort_id: e.cohort_id,
      status: e.status,
      enrolled_at: e.enrolled_at,
      completed_at: e.completed_at,
      dropout_reason: e.dropout_reason,
      cohort_name: cohortName,
      start_date: cohort?.start_date ?? "",
      end_date: cohort?.end_date ?? "",
      course_title: courseTitle,
    };
  });

  const attendanceHistory: TraineeAttendanceHistoryItem[] = (
    attendanceRes.data ?? []
  ).map((rec) => {
    const meta = enrollmentMetaMap.get(rec.enrollment_id);
    return {
      id: rec.id,
      session_date: rec.session_date,
      status: rec.status,
      notes: rec.notes,
      cohort_name: meta?.cohort_name ?? "Cohort",
      course_title: meta?.course_title ?? "Course",
    };
  });

  const progressMap = new Map<
    string,
    {
      is_completed: boolean;
      practical_score: number | null;
      theoretical_score: number | null;
    }
  >();

  for (const p of progressRes.data ?? []) {
    progressMap.set(`${p.enrollment_id}:${p.module_id}`, {
      is_completed: p.is_completed,
      practical_score:
        p.practical_score !== null ? Number(p.practical_score) : null,
      theoretical_score:
        p.theoretical_score !== null ? Number(p.theoretical_score) : null,
    });
  }

  const enrollmentProgress: TraineeEnrollmentProgress[] =
    sortedRawEnrollments.map((e) => {
      const cohort = unwrapSingle(e.cohort);
      const course = cohort ? unwrapSingle(cohort.course) : null;
      const orderedModules = [...(course?.course_modules ?? [])].sort(
        (a, b) => a.sort_order - b.sort_order
      );

      let completedCount = 0;
      const moduleItems = orderedModules.map((mod) => {
        const entry = progressMap.get(`${e.id}:${mod.id}`);
        const isCompleted = entry?.is_completed ?? false;
        if (isCompleted) completedCount += 1;

        return {
          module_id: mod.id,
          sort_order: mod.sort_order,
          title: mod.title,
          max_practical_score: Number(mod.max_practical_score),
          max_theoretical_score: Number(mod.max_theoretical_score),
          is_completed: isCompleted,
          practical_score: entry?.practical_score ?? null,
          theoretical_score: entry?.theoretical_score ?? null,
        };
      });

      const totalModules = moduleItems.length;
      const progressPercent =
        totalModules === 0
          ? 0
          : Math.round((completedCount / totalModules) * 1000) / 10;

      return {
        enrollment_id: e.id,
        cohort_id: e.cohort_id,
        cohort_name: cohort?.name ?? "Cohort",
        course_title: course?.title ?? "Course",
        status: e.status,
        completed_modules: completedCount,
        total_modules: totalModules,
        progress_percent: progressPercent,
        modules: moduleItems,
      };
    });

  const trainerNotes: TrainerFeedbackItem[] = (notesRes.data ?? []).map((n) => {
    const meta = enrollmentMetaMap.get(n.enrollment_id);
    const mod = unwrapSingle(n.module);
    const trainer = unwrapSingle(n.trainer);
    return {
      id: n.id,
      enrollment_id: n.enrollment_id,
      trainee_id: trainee.id,
      trainee_name: trainee.full_name,
      trainee_code: trainee.trainee_code,
      cohort_name: meta?.cohort_name ?? "Cohort",
      course_title: meta?.course_title ?? "Course",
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
    attendanceHistory,
    enrollmentProgress,
    trainerNotes,
    modulesByEnrollment,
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
