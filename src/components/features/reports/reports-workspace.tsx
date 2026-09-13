"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Award,
  Download,
  FileSpreadsheet,
  Loader2,
  Printer,
  RotateCcw,
  Search,
} from "lucide-react";
import type { EnrollmentSummaryRow, ReportFilters } from "@/lib/reports";
import type { EnrollmentStatus, UserRole } from "@/types/database";
import type {
  ReportBranchOption,
  ReportCohortOption,
  ReportCourseOption,
} from "./types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

const STATUS_LABELS: Record<EnrollmentStatus, string> = {
  active: "Active",
  completed: "Completed",
  dropped_out: "Dropped Out",
};

const STATUS_FILTER_LABELS: Record<string, string> = {
  all: "All Statuses",
  active: "Active",
  completed: "Completed",
  dropped_out: "Dropped Out",
};

function statusBadgeVariant(
  status: EnrollmentStatus
): "default" | "secondary" | "destructive" | "outline" {
  if (status === "active") return "default";
  if (status === "completed") return "secondary";
  return "destructive";
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

export function ReportsWorkspace({
  userRole,
  branches,
  courses,
  cohorts,
  filters,
  rows,
  generatedDateGc,
}: {
  userRole: UserRole;
  branches: ReportBranchOption[];
  courses: ReportCourseOption[];
  cohorts: ReportCohortOption[];
  filters: ReportFilters;
  rows: EnrollmentSummaryRow[];
  generatedDateGc: string;
}) {
  const router = useRouter();
  const [searchInput, setSearchInput] = useState(filters.q);
  const [isNavigating, startNavTransition] = useTransition();

  const branchLabels = useMemo(() => {
    const map = new Map<string, string>([["all", "All Branches"]]);
    branches.forEach((b) => map.set(b.id, `${b.name} (${b.code})`));
    return map;
  }, [branches]);

  const courseLabels = useMemo(() => {
    const map = new Map<string, string>([["all", "All Courses"]]);
    courses.forEach((c) => map.set(c.id, `${c.title} (${c.code})`));
    return map;
  }, [courses]);

  const filteredCohorts = useMemo(() => {
    return cohorts.filter((c) => {
      if (
        userRole === "super_admin" &&
        filters.branchId !== "all" &&
        c.branch_id !== filters.branchId
      ) {
        return false;
      }
      if (filters.courseId !== "all" && c.course_id !== filters.courseId) {
        return false;
      }
      return true;
    });
  }, [cohorts, filters.branchId, filters.courseId, userRole]);

  const cohortLabels = useMemo(() => {
    const map = new Map<string, string>([["all", "All Cohorts"]]);
    filteredCohorts.forEach((c) =>
      map.set(c.id, `${c.name} · ${c.course_title} (${c.branch_code})`)
    );
    return map;
  }, [filteredCohorts]);

  const kpis = useMemo(() => {
    const enrolled = rows.length;
    const completed = rows.filter((r) => r.status === "completed").length;

    const totalSessions = rows.reduce(
      (acc, r) => acc + r.total_attendance_sessions,
      0
    );
    const presentSessions = rows.reduce(
      (acc, r) => acc + r.present_sessions,
      0
    );
    const avgAttendance =
      totalSessions === 0 ? 0 : round1((presentSessions / totalSessions) * 100);

    const avgProgress =
      enrolled === 0
        ? 0
        : round1(
            rows.reduce((acc, r) => acc + Number(r.progress_percent), 0) /
              enrolled
          );

    const practicalValues = rows
      .map((r) => r.avg_practical_score)
      .filter((v): v is number => v !== null)
      .map(Number);
    const avgPractical =
      practicalValues.length === 0
        ? null
        : round1(
            practicalValues.reduce((acc, v) => acc + v, 0) /
              practicalValues.length
          );

    const theoreticalValues = rows
      .map((r) => r.avg_theoretical_score)
      .filter((v): v is number => v !== null)
      .map(Number);
    const avgTheoretical =
      theoreticalValues.length === 0
        ? null
        : round1(
            theoreticalValues.reduce((acc, v) => acc + v, 0) /
              theoreticalValues.length
          );

    return {
      enrolled,
      completed,
      avgAttendance,
      avgProgress,
      avgPractical,
      avgTheoretical,
    };
  }, [rows]);

  function buildSearchParams(next: Partial<ReportFilters>): URLSearchParams {
    const merged: ReportFilters = { ...filters, ...next };
    const query = new URLSearchParams();

    if (
      userRole === "super_admin" &&
      merged.branchId &&
      merged.branchId !== "all"
    ) {
      query.set("branch", merged.branchId);
    }
    if (merged.courseId && merged.courseId !== "all") {
      query.set("course", merged.courseId);
    }
    if (merged.cohortId && merged.cohortId !== "all") {
      query.set("cohort", merged.cohortId);
    }
    if (merged.status && merged.status !== "all") {
      query.set("status", merged.status);
    }
    if (merged.q.trim()) {
      query.set("q", merged.q.trim());
    }

    return query;
  }

  function applyFilters(next: Partial<ReportFilters>) {
    const query = buildSearchParams(next);
    const qs = query.toString();
    startNavTransition(() => {
      router.push(qs ? `/reports?${qs}` : "/reports");
    });
  }

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    applyFilters({ q: searchInput });
  }

  function handleResetFilters() {
    setSearchInput("");
    startNavTransition(() => {
      router.push("/reports");
    });
  }

  const exportQueryString = buildSearchParams(filters).toString();
  const performanceCsvHref = exportQueryString
    ? `/api/reports/export?format=summary&${exportQueryString}`
    : "/api/reports/export?format=summary";

  const hasSelectedCohort = filters.cohortId !== "all";
  const attendanceCsvHref = hasSelectedCohort
    ? `/api/reports/export?format=attendance&cohort=${encodeURIComponent(filters.cohortId)}`
    : "#";

  const activeBranchLabel =
    userRole === "super_admin"
      ? (branchLabels.get(filters.branchId) ?? "All Branches")
      : (branchLabels.get(filters.branchId) ?? "Assigned Branch");
  const activeCourseLabel =
    courseLabels.get(filters.courseId) ?? "All Courses";
  const activeCohortLabel =
    cohortLabels.get(filters.cohortId) ?? "All Cohorts";
  const activeStatusLabel =
    STATUS_FILTER_LABELS[filters.status] ?? "All Statuses";

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* Official Print Header (Print Only) */}
      <div className="hidden border-b-2 border-foreground pb-4 print:block">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
              EMYC Training Management &amp; Tracking System
            </p>
            <h1 className="text-2xl font-bold tracking-tight">
              EMYC Training Operations Report
            </h1>
          </div>
          <div className="text-right text-xs">
            <p className="font-semibold">Generated (GC)</p>
            <p className="font-mono">{generatedDateGc}</p>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-xs text-muted-foreground">
          <span>
            <strong className="text-foreground">Branch:</strong>{" "}
            {activeBranchLabel}
          </span>
          <span>
            <strong className="text-foreground">Course:</strong>{" "}
            {activeCourseLabel}
          </span>
          <span>
            <strong className="text-foreground">Cohort:</strong>{" "}
            {activeCohortLabel}
          </span>
          <span>
            <strong className="text-foreground">Status:</strong>{" "}
            {activeStatusLabel}
          </span>
          {filters.q ? (
            <span>
              <strong className="text-foreground">Search:</strong> &ldquo;
              {filters.q}&rdquo;
            </span>
          ) : null}
        </div>
      </div>

      {/* Screen Header & Export Action Bar */}
      <div className="flex flex-col gap-3 border-b pb-4 lg:flex-row lg:items-center lg:justify-between print:hidden">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-semibold tracking-tight">
              Reports &amp; Exports
            </h1>
            {isNavigating ? (
              <Loader2 className="size-4 animate-spin text-muted-foreground" />
            ) : null}
          </div>
          <p className="text-sm text-muted-foreground">
            Filter enrollment performance and export Excel-ready CSVs or PDF
            reports.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href={performanceCsvHref}
            className="inline-flex h-9 items-center gap-1.5 rounded-md border bg-background px-3 text-xs font-medium transition-colors hover:bg-muted"
          >
            <Download className="size-3.5" />
            Export Performance CSV
          </a>

          {hasSelectedCohort ? (
            <a
              href={attendanceCsvHref}
              className="inline-flex h-9 items-center gap-1.5 rounded-md border bg-background px-3 text-xs font-medium transition-colors hover:bg-muted"
            >
              <FileSpreadsheet className="size-3.5" />
              Export Attendance CSV
            </a>
          ) : (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled
              title="Select a specific Cohort to export its attendance sheet CSV"
              className="h-9 gap-1.5 text-xs"
            >
              <FileSpreadsheet className="size-3.5" />
              Export Attendance CSV
            </Button>
          )}

          <Button
            type="button"
            size="sm"
            onClick={() => window.print()}
            className="h-9 gap-1.5 text-xs"
          >
            <Printer className="size-3.5" />
            Print / Save PDF Report
          </Button>
        </div>
      </div>

      {/* Multi-Filter Bar */}
      <div className="space-y-3 rounded-lg border bg-background p-4 print:hidden">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {userRole === "super_admin" ? (
            <div className="space-y-1.5">
              <Label>Branch</Label>
              <Select
                value={filters.branchId}
                onValueChange={(value) =>
                  applyFilters({ branchId: value ?? "all", cohortId: "all" })
                }
              >
                <SelectTrigger className="h-10 w-full">
                  <SelectValue>
                    {(value: string | null) =>
                      branchLabels.get(value ?? "all") ?? "All Branches"
                    }
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Branches</SelectItem>
                  {branches.map((b) => (
                    <SelectItem key={b.id} value={b.id}>
                      {b.name} ({b.code})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ) : null}

          <div className="space-y-1.5">
            <Label>Course</Label>
            <Select
              value={filters.courseId}
              onValueChange={(value) =>
                applyFilters({ courseId: value ?? "all", cohortId: "all" })
              }
            >
              <SelectTrigger className="h-10 w-full">
                <SelectValue>
                  {(value: string | null) =>
                    courseLabels.get(value ?? "all") ?? "All Courses"
                  }
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Courses</SelectItem>
                {courses.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.title} ({c.code})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label>Cohort</Label>
            <Select
              value={filters.cohortId}
              onValueChange={(value) =>
                applyFilters({ cohortId: value ?? "all" })
              }
            >
              <SelectTrigger className="h-10 w-full">
                <SelectValue>
                  {(value: string | null) =>
                    cohortLabels.get(value ?? "all") ?? "All Cohorts"
                  }
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Cohorts</SelectItem>
                {filteredCohorts.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.name} · {c.course_title} ({c.branch_code})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label>Status</Label>
            <Select
              value={filters.status}
              onValueChange={(value) =>
                applyFilters({
                  status:
                    value === "active" ||
                    value === "completed" ||
                    value === "dropped_out"
                      ? value
                      : "all",
                })
              }
            >
              <SelectTrigger className="h-10 w-full">
                <SelectValue>
                  {(value: string | null) =>
                    STATUS_FILTER_LABELS[value ?? "all"] ?? "All Statuses"
                  }
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Statuses</SelectItem>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="completed">Completed</SelectItem>
                <SelectItem value="dropped_out">Dropped Out</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <form
          onSubmit={handleSearchSubmit}
          className="flex flex-col gap-2 sm:flex-row sm:items-center"
        >
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search by trainee name or EMYC-... unique ID..."
              className="h-10 pl-9"
            />
          </div>
          <div className="flex gap-2">
            <Button type="submit" variant="outline" className="h-10">
              Apply Search
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={handleResetFilters}
              className="h-10 gap-1.5"
            >
              <RotateCcw className="size-3.5" />
              Reset
            </Button>
          </div>
        </form>
      </div>

      {/* Filtered Summary KPI Row */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <Card className="rounded-lg border shadow-none">
          <CardHeader className="pb-1">
            <CardDescription className="text-[11px] font-semibold uppercase tracking-wider">
              Enrolled
            </CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold tabular-nums">
              {kpis.enrolled}
            </p>
          </CardContent>
        </Card>

        <Card className="rounded-lg border shadow-none">
          <CardHeader className="pb-1">
            <CardDescription className="text-[11px] font-semibold uppercase tracking-wider">
              Completed
            </CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold tabular-nums">
              {kpis.completed}
            </p>
          </CardContent>
        </Card>

        <Card className="rounded-lg border shadow-none">
          <CardHeader className="pb-1">
            <CardDescription className="text-[11px] font-semibold uppercase tracking-wider">
              Avg Attendance
            </CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold tabular-nums">
              {kpis.avgAttendance}%
            </p>
          </CardContent>
        </Card>

        <Card className="rounded-lg border shadow-none">
          <CardHeader className="pb-1">
            <CardDescription className="text-[11px] font-semibold uppercase tracking-wider">
              Avg Progress
            </CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold tabular-nums">
              {kpis.avgProgress}%
            </p>
          </CardContent>
        </Card>

        <Card className="rounded-lg border shadow-none">
          <CardHeader className="pb-1">
            <CardDescription className="text-[11px] font-semibold uppercase tracking-wider">
              Avg Practical
            </CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold tabular-nums">
              {kpis.avgPractical ?? "—"}
            </p>
          </CardContent>
        </Card>

        <Card className="rounded-lg border shadow-none">
          <CardHeader className="pb-1">
            <CardDescription className="text-[11px] font-semibold uppercase tracking-wider">
              Avg Theory
            </CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold tabular-nums">
              {kpis.avgTheoretical ?? "—"}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Desktop Report Table (Always rendered in print too) */}
      <div className="hidden rounded-lg border bg-background md:block print:block">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Unique ID</TableHead>
              <TableHead>Trainee Name</TableHead>
              <TableHead>Branch</TableHead>
              <TableHead>Course &amp; Cohort</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Attendance %</TableHead>
              <TableHead>Modules</TableHead>
              <TableHead>Practical</TableHead>
              <TableHead>Theory</TableHead>
              <TableHead className="text-right print:hidden">Action</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={10}
                  className="py-10 text-center text-muted-foreground"
                >
                  No enrollments match the active filters.
                </TableCell>
              </TableRow>
            ) : (
              rows.map((row) => {
                const attendancePct =
                  row.total_attendance_sessions === 0
                    ? 0
                    : round1(
                        (row.present_sessions / row.total_attendance_sessions) *
                          100
                      );

                return (
                  <TableRow key={row.enrollment_id}>
                    <TableCell className="font-mono text-xs font-semibold">
                      {row.trainee_code}
                    </TableCell>
                    <TableCell className="font-medium">
                      <Link
                        href={`/trainees/${row.trainee_id}`}
                        className="hover:underline"
                      >
                        {row.trainee_name}
                      </Link>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {row.branch_code}
                    </TableCell>
                    <TableCell>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">
                          {row.course_title}
                        </p>
                        <p className="truncate text-xs text-muted-foreground">
                          {row.cohort_name}
                        </p>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant={statusBadgeVariant(row.status)}>
                        {STATUS_LABELS[row.status]}
                      </Badge>
                    </TableCell>
                    <TableCell className="font-mono text-xs tabular-nums">
                      {row.total_attendance_sessions === 0
                        ? "—"
                        : `${attendancePct}% (${row.present_sessions}/${row.total_attendance_sessions})`}
                    </TableCell>
                    <TableCell className="font-mono text-xs tabular-nums">
                      {row.completed_modules}/{row.total_modules} ·{" "}
                      {row.progress_percent}%
                    </TableCell>
                    <TableCell className="font-mono text-xs tabular-nums">
                      {row.avg_practical_score ?? "—"}
                    </TableCell>
                    <TableCell className="font-mono text-xs tabular-nums">
                      {row.avg_theoretical_score ?? "—"}
                    </TableCell>
                    <TableCell className="text-right print:hidden">
                      {row.status === "completed" ? (
                        <Link
                          href={`/certificates/${row.enrollment_id}`}
                          className="inline-flex h-8 items-center gap-1 rounded-md border px-2.5 text-xs font-medium transition-colors hover:bg-muted"
                        >
                          <Award className="size-3.5" />
                          Certificate
                        </Link>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>

      {/* Mobile Cards (Hidden in print) */}
      <div className="space-y-3 md:hidden print:hidden">
        {rows.length === 0 ? (
          <Card className="rounded-lg border shadow-none">
            <CardContent className="py-8 text-center text-sm text-muted-foreground">
              No enrollments match the active filters.
            </CardContent>
          </Card>
        ) : (
          rows.map((row) => {
            const attendancePct =
              row.total_attendance_sessions === 0
                ? 0
                : round1(
                    (row.present_sessions / row.total_attendance_sessions) * 100
                  );

            return (
              <Card
                key={row.enrollment_id}
                className="rounded-lg border shadow-none"
              >
                <CardContent className="space-y-3 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <Link
                        href={`/trainees/${row.trainee_id}`}
                        className="truncate font-semibold hover:underline"
                      >
                        {row.trainee_name}
                      </Link>
                      <p className="font-mono text-xs text-muted-foreground">
                        {row.trainee_code} · {row.branch_code}
                      </p>
                    </div>
                    <Badge variant={statusBadgeVariant(row.status)}>
                      {STATUS_LABELS[row.status]}
                    </Badge>
                  </div>

                  <p className="text-xs text-muted-foreground">
                    {row.course_title} · {row.cohort_name}
                  </p>

                  <div className="grid grid-cols-2 gap-2 border-t pt-2.5 text-xs">
                    <div>
                      <span className="text-muted-foreground">Attendance: </span>
                      <span className="font-mono font-semibold">
                        {row.total_attendance_sessions === 0
                          ? "—"
                          : `${attendancePct}%`}
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="text-muted-foreground">Modules: </span>
                      <span className="font-mono font-semibold">
                        {row.completed_modules}/{row.total_modules} (
                        {row.progress_percent}%)
                      </span>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Practical: </span>
                      <span className="font-mono font-semibold">
                        {row.avg_practical_score ?? "—"}
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="text-muted-foreground">Theory: </span>
                      <span className="font-mono font-semibold">
                        {row.avg_theoretical_score ?? "—"}
                      </span>
                    </div>
                  </div>

                  {row.status === "completed" ? (
                    <Link
                      href={`/certificates/${row.enrollment_id}`}
                      className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-md border text-xs font-medium transition-colors hover:bg-muted"
                    >
                      <Award className="size-3.5" />
                      View Certificate
                    </Link>
                  ) : null}
                </CardContent>
              </Card>
            );
          })
        )}
      </div>
    </div>
  );
}
