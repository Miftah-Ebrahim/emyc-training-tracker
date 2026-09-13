import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUserProfile } from "@/lib/auth";
import { buildCsvDocument } from "@/lib/csv";
import {
  fetchReportSummaryRows,
  normalizeReportFilters,
} from "@/lib/reports";
import { createClient } from "@/lib/supabase/server";
import type { AttendanceStatus } from "@/types/database";

const uuidSchema = z.string().uuid();

const ATTENDANCE_SHORT: Record<AttendanceStatus, string> = {
  present: "P",
  absent: "A",
  late: "L",
  excused: "E",
};

function unwrapSingle<T>(value: T | T[] | null | undefined): T | null {
  if (!value) return null;
  return Array.isArray(value) ? (value[0] ?? null) : value;
}

export async function GET(request: Request) {
  const profile = await getCurrentUserProfile();
  if (!profile) {
    return NextResponse.json(
      { ok: false, error: "Authentication required." },
      { status: 401 }
    );
  }

  const { searchParams } = new URL(request.url);
  const format = searchParams.get("format") === "attendance" ? "attendance" : "summary";
  const todayGc = new Date().toISOString().slice(0, 10);
  const supabase = await createClient();

  if (format === "attendance") {
    const cohortParam = searchParams.get("cohort");
    if (!cohortParam || !uuidSchema.safeParse(cohortParam).success) {
      return NextResponse.json(
        { ok: false, error: "A valid cohort ID is required for attendance CSV export." },
        { status: 400 }
      );
    }

    const { data: cohort, error: cohortError } = await supabase
      .from("cohorts")
      .select("id, name, branch_id")
      .eq("id", cohortParam)
      .maybeSingle();

    if (cohortError || !cohort) {
      return NextResponse.json(
        { ok: false, error: "Cohort not found." },
        { status: 404 }
      );
    }

    if (
      profile.role === "trainer" &&
      (!profile.branch_id || cohort.branch_id !== profile.branch_id)
    ) {
      return NextResponse.json(
        { ok: false, error: "Forbidden: branch access denied." },
        { status: 403 }
      );
    }

    const [enrollmentsRes, recordsRes] = await Promise.all([
      supabase
        .from("enrollments")
        .select("id, status, trainee:trainees(full_name, trainee_code)")
        .eq("cohort_id", cohort.id),
      supabase
        .from("attendance_records")
        .select("enrollment_id, session_date, status")
        .eq("cohort_id", cohort.id)
        .order("session_date", { ascending: true })
        .limit(10000),
    ]);

    const datesSet = new Set<string>();
    const recordsByEnrollment = new Map<
      string,
      Record<string, AttendanceStatus>
    >();

    for (const rec of recordsRes.data ?? []) {
      datesSet.add(rec.session_date);
      let bucket = recordsByEnrollment.get(rec.enrollment_id);
      if (!bucket) {
        bucket = {};
        recordsByEnrollment.set(rec.enrollment_id, bucket);
      }
      bucket[rec.session_date] = rec.status;
    }

    const dates = Array.from(datesSet).sort((a, b) => a.localeCompare(b));

    const enrollmentRows = (enrollmentsRes.data ?? [])
      .filter((e) => e.status === "active" || recordsByEnrollment.has(e.id))
      .map((e) => {
        const trainee = unwrapSingle(e.trainee);
        return {
          enrollment_id: e.id,
          trainee_code: trainee?.trainee_code ?? "",
          full_name: trainee?.full_name ?? "Trainee",
        };
      })
      .sort((a, b) => a.full_name.localeCompare(b.full_name));

    const headers = [
      "trainee_code",
      "full_name",
      ...dates,
      "attendance_rate_percent",
    ];

    const csvRows = enrollmentRows.map((row) => {
      const recMap = recordsByEnrollment.get(row.enrollment_id) ?? {};
      const recordedStatuses = dates
        .map((d) => recMap[d])
        .filter((s): s is AttendanceStatus => Boolean(s));
      const attended = recordedStatuses.filter(
        (s) => s === "present" || s === "late"
      ).length;
      const rate =
        recordedStatuses.length === 0
          ? 0
          : Math.round((attended / recordedStatuses.length) * 1000) / 10;

      return [
        row.trainee_code,
        row.full_name,
        ...dates.map((d) => (recMap[d] ? ATTENDANCE_SHORT[recMap[d]] : "")),
        rate,
      ];
    });

    const slug = cohort.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");

    const csv = buildCsvDocument(headers, csvRows);
    return new Response(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="emyc-attendance-${slug || "cohort"}-${todayGc}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  }

  // Performance summary CSV
  const filters = normalizeReportFilters(profile, {
    branch: searchParams.get("branch"),
    course: searchParams.get("course"),
    cohort: searchParams.get("cohort"),
    status: searchParams.get("status"),
    q: searchParams.get("q"),
  });

  const rows = await fetchReportSummaryRows(supabase, filters);

  const headers = [
    "Unique Trainee ID",
    "Full Name",
    "Gender",
    "Age",
    "Phone",
    "Branch Code",
    "Branch Name",
    "Course",
    "Cohort",
    "Start Date (GC)",
    "End Date (GC)",
    "Status",
    "Enrolled At (GC)",
    "Completed At (GC)",
    "Completed Modules",
    "Total Modules",
    "Progress %",
    "Avg Practical Score",
    "Avg Theoretical Score",
    "Present Sessions",
    "Total Sessions",
    "Attendance Rate %",
  ];

  const csvRows = rows.map((r) => {
    const attendanceRate =
      r.total_attendance_sessions === 0
        ? 0
        : Math.round(
            (r.present_sessions / r.total_attendance_sessions) * 1000
          ) / 10;

    return [
      r.trainee_code,
      r.trainee_name,
      r.gender,
      r.age,
      r.phone,
      r.branch_code,
      r.branch_name,
      r.course_title,
      r.cohort_name,
      r.start_date,
      r.end_date,
      r.status,
      r.enrolled_at,
      r.completed_at ?? "",
      r.completed_modules,
      r.total_modules,
      r.progress_percent,
      r.avg_practical_score ?? "",
      r.avg_theoretical_score ?? "",
      r.present_sessions,
      r.total_attendance_sessions,
      attendanceRate,
    ];
  });

  const csv = buildCsvDocument(headers, csvRows);
  return new Response(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="emyc-performance-report-${todayGc}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
