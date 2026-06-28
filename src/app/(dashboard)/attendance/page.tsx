import { Suspense } from "react";
import { connection } from "next/server";
import { requireAuth } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { AttendanceWorkspace } from "@/components/features/attendance/attendance-workspace";
import type {
  AttendanceBranchOption,
  AttendanceCohortOption,
  AttendanceHistoryMatrix,
  AttendanceMatrixRow,
  AttendanceRosterItem,
  RecentSessionSummary,
} from "@/components/features/attendance/types";
import type { AttendanceStatus } from "@/types/database";

function unwrapSingle<T>(value: T | T[] | null | undefined): T | null {
  if (!value) return null;
  return Array.isArray(value) ? (value[0] ?? null) : value;
}

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

async function AttendancePageContent({
  searchParams,
}: {
  searchParams: Promise<{ branch?: string; cohort?: string; date?: string }>;
}) {
  await connection();
  const profile = await requireAuth();
  const params = await searchParams;
  const supabase = await createClient();

  const todayGc = new Date().toISOString().slice(0, 10);
  const selectedDate =
    params.date && DATE_REGEX.test(params.date) ? params.date : todayGc;

  const [branchesRes, cohortsRes] = await Promise.all([
    supabase
      .from("branches")
      .select("id, code, name")
      .eq("is_active", true)
      .order("name", { ascending: true }),
    supabase
      .from("cohorts")
      .select(
        "id, branch_id, name, start_date, end_date, branch:branches(id, code, name), course:courses(id, title)"
      )
      .eq("is_active", true)
      .order("start_date", { ascending: false }),
  ]);

  const branches: AttendanceBranchOption[] = branchesRes.data ?? [];

  const cohorts: AttendanceCohortOption[] = (cohortsRes.data ?? []).map((c) => {
    const branch = unwrapSingle(c.branch);
    const course = unwrapSingle(c.course);
    return {
      id: c.id,
      branch_id: c.branch_id,
      branch_code: branch?.code ?? "—",
      branch_name: branch?.name ?? "Branch",
      course_title: course?.title ?? "Course",
      name: c.name,
      start_date: c.start_date,
      end_date: c.end_date,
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

  const selectedCohortId =
    params.cohort && scopedCohorts.some((c) => c.id === params.cohort)
      ? params.cohort
      : (scopedCohorts[0]?.id ?? "");

  let roster: AttendanceRosterItem[] = [];
  let hasExistingRecords = false;
  let recentSessions: RecentSessionSummary[] = [];
  let historyMatrix: AttendanceHistoryMatrix = { dates: [], rows: [] };

  if (selectedCohortId) {
    const [enrollmentsRes, allRecordsRes] = await Promise.all([
      supabase
        .from("enrollments")
        .select("id, status, trainee:trainees(id, full_name, trainee_code)")
        .eq("cohort_id", selectedCohortId),
      supabase
        .from("attendance_records")
        .select("enrollment_id, session_date, status, notes")
        .eq("cohort_id", selectedCohortId)
        .order("session_date", { ascending: false })
        .limit(5000),
    ]);

    const allRecords = allRecordsRes.data ?? [];
    const selectedSessionMap = new Map<
      string,
      { status: AttendanceStatus; notes: string | null }
    >();
    const summaryByDate = new Map<string, RecentSessionSummary>();
    const distinctDatesSet = new Set<string>();
    const recordsByEnrollment = new Map<
      string,
      Record<string, AttendanceStatus>
    >();

    for (const rec of allRecords) {
      distinctDatesSet.add(rec.session_date);

      if (rec.session_date === selectedDate) {
        selectedSessionMap.set(rec.enrollment_id, {
          status: rec.status,
          notes: rec.notes,
        });
      }

      let bucket = summaryByDate.get(rec.session_date);
      if (!bucket && summaryByDate.size < 15) {
        bucket = {
          session_date: rec.session_date,
          present: 0,
          absent: 0,
          late: 0,
          excused: 0,
        };
        summaryByDate.set(rec.session_date, bucket);
      }
      if (bucket) {
        bucket[rec.status] += 1;
      }

      let perEnrollment = recordsByEnrollment.get(rec.enrollment_id);
      if (!perEnrollment) {
        perEnrollment = {};
        recordsByEnrollment.set(rec.enrollment_id, perEnrollment);
      }
      perEnrollment[rec.session_date] = rec.status;
    }

    hasExistingRecords = selectedSessionMap.size > 0;
    recentSessions = Array.from(summaryByDate.values());

    const allEnrollments = enrollmentsRes.data ?? [];

    roster = allEnrollments
      .filter((e) => e.status === "active")
      .map((e) => {
        const trainee = unwrapSingle(e.trainee);
        const existing = selectedSessionMap.get(e.id);
        return {
          enrollment_id: e.id,
          trainee_id: trainee?.id ?? "",
          trainee_code: trainee?.trainee_code ?? "",
          full_name: trainee?.full_name ?? "Trainee",
          status: existing?.status ?? ("present" as const),
          notes: existing?.notes ?? "",
          hasSavedRecord: Boolean(existing),
        };
      })
      .sort((a, b) => a.full_name.localeCompare(b.full_name));

    const dates = Array.from(distinctDatesSet).sort((a, b) =>
      b.localeCompare(a)
    );

    const matrixRows: AttendanceMatrixRow[] = allEnrollments
      .filter(
        (e) => e.status === "active" || recordsByEnrollment.has(e.id)
      )
      .map((e) => {
        const trainee = unwrapSingle(e.trainee);
        const recMap = recordsByEnrollment.get(e.id) ?? {};
        const statuses = Object.values(recMap);
        const totalSessions = statuses.length;
        const attendedSessions = statuses.filter(
          (s) => s === "present" || s === "late"
        ).length;
        const attendanceRate =
          totalSessions === 0
            ? 0
            : Math.round((attendedSessions / totalSessions) * 1000) / 10;

        return {
          enrollment_id: e.id,
          trainee_id: trainee?.id ?? "",
          trainee_code: trainee?.trainee_code ?? "",
          full_name: trainee?.full_name ?? "Trainee",
          enrollment_status: e.status,
          attendance_rate: attendanceRate,
          total_sessions: totalSessions,
          attended_sessions: attendedSessions,
          records_by_date: recMap,
        };
      })
      .sort((a, b) => a.full_name.localeCompare(b.full_name));

    historyMatrix = { dates, rows: matrixRows };
  }

  return (
    <AttendanceWorkspace
      userRole={profile.role}
      branches={branches}
      cohorts={cohorts}
      selectedBranchId={selectedBranchId}
      selectedCohortId={selectedCohortId}
      selectedDate={selectedDate}
      roster={roster}
      hasExistingRecords={hasExistingRecords}
      recentSessions={recentSessions}
      historyMatrix={historyMatrix}
    />
  );
}

export default function AttendancePage({
  searchParams,
}: {
  searchParams: Promise<{ branch?: string; cohort?: string; date?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl text-sm text-muted-foreground">
          Loading daily attendance...
        </div>
      }
    >
      <AttendancePageContent searchParams={searchParams} />
    </Suspense>
  );
}
