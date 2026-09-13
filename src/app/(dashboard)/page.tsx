import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  BookCheck,
  CheckCircle2,
  ClipboardCheck,
  MessageSquare,
  Shield,
  Star,
  TrendingDown,
  Users,
} from "lucide-react";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import {
  DashboardAnalyticsCharts,
  DashboardBranchFilter,
} from "@/components/features/dashboard/dashboard-analytics";
import type {
  DashboardBranchOption,
  PerformanceChartPoint,
  StatusDistributionPoint,
  WatchlistItem,
} from "@/components/features/dashboard/types";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

const uuidSchema = z.string().uuid();

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

async function OverviewContent({
  searchParams,
}: {
  searchParams: Promise<{ branch?: string }>;
}) {
  await connection();
  const profile = await requireAuth();
  const params = await searchParams;
  const supabase = await createClient();

  const { data: branchesData } = await supabase
    .from("branches")
    .select("id, code, name")
    .eq("is_active", true)
    .order("name", { ascending: true });

  const branches: DashboardBranchOption[] = branchesData ?? [];

  let effectiveBranchId: string | null = null;
  let selectedBranchId = "all";

  if (profile.role === "trainer") {
    effectiveBranchId = profile.branch_id ?? "__unassigned__";
    selectedBranchId = profile.branch_id ?? "all";
  } else if (
    params.branch &&
    uuidSchema.safeParse(params.branch).success &&
    branches.some((b) => b.id === params.branch)
  ) {
    effectiveBranchId = params.branch;
    selectedBranchId = params.branch;
  }

  let summaryQuery = supabase.from("v_enrollment_summary").select("*");
  let feedbackQuery = supabase
    .from("trainee_feedback")
    .select("overall_rating, branch_id");
  let activeCohortsQuery = supabase
    .from("cohorts")
    .select("id")
    .eq("is_active", true);

  if (effectiveBranchId && effectiveBranchId !== "__unassigned__") {
    summaryQuery = summaryQuery.eq("branch_id", effectiveBranchId);
    feedbackQuery = feedbackQuery.eq("branch_id", effectiveBranchId);
    activeCohortsQuery = activeCohortsQuery.eq("branch_id", effectiveBranchId);
  }

  const [summaryRes, feedbackRes, activeCohortsRes] =
    effectiveBranchId === "__unassigned__"
      ? [{ data: [] }, { data: [] }, { data: [] }]
      : await Promise.all([summaryQuery, feedbackQuery, activeCohortsQuery]);

  const rows = summaryRes.data ?? [];
  const feedbackRows = feedbackRes.data ?? [];
  const activeCohortIds = new Set(
    (activeCohortsRes.data ?? []).map((c) => c.id)
  );

  // KPI calculations
  const totalEnrollments = rows.length;
  const activeCount = rows.filter((r) => r.status === "active").length;
  const completedCount = rows.filter((r) => r.status === "completed").length;
  const droppedOutCount = rows.filter(
    (r) => r.status === "dropped_out"
  ).length;

  const completionRate =
    totalEnrollments === 0
      ? 0
      : round1((completedCount / totalEnrollments) * 100);
  const dropoutRate =
    totalEnrollments === 0
      ? 0
      : round1((droppedOutCount / totalEnrollments) * 100);

  const totalAttSessions = rows.reduce(
    (acc, r) => acc + r.total_attendance_sessions,
    0
  );
  const totalPresentSessions = rows.reduce(
    (acc, r) => acc + r.present_sessions,
    0
  );
  const avgAttendanceRate =
    totalAttSessions === 0
      ? 0
      : round1((totalPresentSessions / totalAttSessions) * 100);

  const avgModuleProgress =
    totalEnrollments === 0
      ? 0
      : round1(
          rows.reduce((acc, r) => acc + Number(r.progress_percent), 0) /
            totalEnrollments
        );

  const feedbackCount = feedbackRows.length;
  const avgFeedbackRating =
    feedbackCount === 0
      ? null
      : round1(
          feedbackRows.reduce((acc, f) => acc + f.overall_rating, 0) /
            feedbackCount
        );

  // Chart 1: Branch performance (when Super Admin views All Branches) OR Cohort performance
  const compareByBranch =
    profile.role === "super_admin" && selectedBranchId === "all";

  const performanceBuckets = new Map<
    string,
    {
      name: string;
      presentSessions: number;
      totalSessions: number;
      progressSum: number;
      count: number;
    }
  >();

  for (const r of rows) {
    const key = compareByBranch ? r.branch_id : r.cohort_id;
    const label = compareByBranch
      ? r.branch_code
      : r.cohort_name.length > 18
        ? `${r.cohort_name.slice(0, 16)}…`
        : r.cohort_name;

    let bucket = performanceBuckets.get(key);
    if (!bucket) {
      bucket = {
        name: label,
        presentSessions: 0,
        totalSessions: 0,
        progressSum: 0,
        count: 0,
      };
      performanceBuckets.set(key, bucket);
    }

    bucket.presentSessions += r.present_sessions;
    bucket.totalSessions += r.total_attendance_sessions;
    bucket.progressSum += Number(r.progress_percent);
    bucket.count += 1;
  }

  const performanceData: PerformanceChartPoint[] = Array.from(
    performanceBuckets.values()
  ).map((b) => ({
    name: b.name,
    avgAttendance:
      b.totalSessions === 0
        ? 0
        : round1((b.presentSessions / b.totalSessions) * 100),
    avgProgress: b.count === 0 ? 0 : round1(b.progressSum / b.count),
    enrollments: b.count,
  }));

  // Chart 2: Status Distribution
  const statusData: StatusDistributionPoint[] = [
    {
      status: "Active",
      count: activeCount,
      percent:
        totalEnrollments === 0
          ? 0
          : round1((activeCount / totalEnrollments) * 100),
    },
    {
      status: "Completed",
      count: completedCount,
      percent: completionRate,
    },
    {
      status: "Dropped Out",
      count: droppedOutCount,
      percent: dropoutRate,
    },
  ];

  // Early Intervention Watchlist ("Needs Attention", max 8)
  const watchlist: WatchlistItem[] = rows
    .filter((r) => {
      if (r.status !== "active") return false;
      const attRate =
        r.total_attendance_sessions > 0
          ? (r.present_sessions / r.total_attendance_sessions) * 100
          : null;
      const lowAttendance = attRate !== null && attRate < 75;
      const zeroProgress =
        activeCohortIds.has(r.cohort_id) && Number(r.progress_percent) === 0;
      return lowAttendance || zeroProgress;
    })
    .map((r) => {
      const attRate =
        r.total_attendance_sessions > 0
          ? round1((r.present_sessions / r.total_attendance_sessions) * 100)
          : null;
      const lowAttendance = attRate !== null && attRate < 75;
      const zeroProgress =
        activeCohortIds.has(r.cohort_id) && Number(r.progress_percent) === 0;

      return {
        enrollment_id: r.enrollment_id,
        trainee_id: r.trainee_id,
        trainee_name: r.trainee_name,
        trainee_code: r.trainee_code,
        branch_code: r.branch_code,
        cohort_name: r.cohort_name,
        attendance_rate: attRate,
        total_sessions: r.total_attendance_sessions,
        progress_percent: Number(r.progress_percent),
        low_attendance: lowAttendance,
        zero_progress: zeroProgress,
      };
    })
    .sort((a, b) => {
      if (a.low_attendance !== b.low_attendance) {
        return a.low_attendance ? -1 : 1;
      }
      const aRate = a.attendance_rate ?? 100;
      const bRate = b.attendance_rate ?? 100;
      if (aRate !== bRate) return aRate - bRate;
      return a.trainee_name.localeCompare(b.trainee_name);
    })
    .slice(0, 8);

  const kpis = [
    {
      label: "Total Enrollments",
      value: String(totalEnrollments),
      sub: `${activeCount} active trainees`,
      icon: Users,
    },
    {
      label: "Completion Rate",
      value: `${completionRate}%`,
      sub: `${completedCount} completed`,
      icon: CheckCircle2,
    },
    {
      label: "Dropout Rate",
      value: `${dropoutRate}%`,
      sub: `${droppedOutCount} dropped out`,
      icon: TrendingDown,
    },
    {
      label: "Avg Attendance",
      value: `${avgAttendanceRate}%`,
      sub: `${totalAttSessions} recorded sessions`,
      icon: ClipboardCheck,
    },
    {
      label: "Avg Progress",
      value: `${avgModuleProgress}%`,
      sub: "Across cohort modules",
      icon: BookCheck,
    },
    {
      label: "Trainee Rating",
      value: avgFeedbackRating !== null ? `${avgFeedbackRating.toFixed(1)} / 5` : "—",
      sub: `${feedbackCount} feedback responses`,
      icon: Star,
    },
  ];

  const quickLinks = [
    { label: "Trainees", href: "/trainees", icon: Users },
    { label: "Attendance", href: "/attendance", icon: ClipboardCheck },
    { label: "Progress", href: "/progress", icon: BookCheck },
    { label: "Feedback", href: "/feedback", icon: MessageSquare },
    { label: "Reports", href: "/reports", icon: BarChart3 },
    ...(profile.role === "super_admin"
      ? [{ label: "Admin", href: "/admin", icon: Shield }]
      : []),
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* Welcome Header & Branch Filter */}
      <div className="flex flex-col gap-3 border-b pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold tracking-tight">
              Welcome back, {profile.full_name}
            </h1>
            <Badge
              variant={profile.role === "super_admin" ? "default" : "secondary"}
            >
              {profile.role === "super_admin" ? "Super Admin" : "Trainer"}
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground">
            {profile.role === "super_admin"
              ? "Executive training operations overview across EMYC centers."
              : profile.branch
                ? `Branch Operations — ${profile.branch.name} (${profile.branch.code})`
                : "Trainer Workspace (No branch assigned yet)"}
          </p>
        </div>

        {profile.role === "super_admin" ? (
          <DashboardBranchFilter
            branches={branches}
            selectedBranchId={selectedBranchId}
          />
        ) : null}
      </div>

      {/* Compact Quick Action Shortcuts */}
      <div className="flex flex-wrap gap-2">
        {quickLinks.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className="inline-flex h-9 items-center gap-1.5 rounded-md border bg-background px-3 text-xs font-medium transition-colors hover:bg-muted"
            >
              <Icon className="size-3.5 text-muted-foreground" />
              <span>{item.label}</span>
              <ArrowRight className="size-3 text-muted-foreground" />
            </Link>
          );
        })}
      </div>

      {/* KPI Summary Strip */}
      <section aria-label="Executive KPIs">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {kpis.map((kpi) => {
            const Icon = kpi.icon;
            return (
              <Card key={kpi.label} className="rounded-lg border shadow-none">
                <CardHeader className="flex flex-row items-center justify-between pb-1.5">
                  <CardDescription className="text-[11px] font-semibold uppercase tracking-wider">
                    {kpi.label}
                  </CardDescription>
                  <Icon className="size-3.5 shrink-0 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <p className="text-2xl font-semibold tracking-tight tabular-nums">
                    {kpi.value}
                  </p>
                  <p className="mt-1 truncate text-[11px] text-muted-foreground">
                    {kpi.sub}
                  </p>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </section>

      {/* Interactive Recharts Analytics */}
      <DashboardAnalyticsCharts
        performanceTitle={
          compareByBranch
            ? "Branch Performance Comparison"
            : "Cohort Performance Comparison"
        }
        performanceSubtitle={
          compareByBranch
            ? "Average Attendance % and Module Progress % across branches"
            : "Average Attendance % and Module Progress % across cohorts"
        }
        performanceData={performanceData}
        statusData={statusData}
      />

      {/* Early Intervention Watchlist */}
      <Card className="rounded-lg border shadow-none">
        <CardHeader className="flex flex-col gap-2 border-b pb-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2 text-base font-semibold">
              <AlertTriangle className="size-4 text-amber-600" />
              Needs Attention — Early Intervention Watchlist
            </CardTitle>
            <CardDescription>
              Active trainees with attendance below 75% or 0% module progress in
              ongoing cohorts.
            </CardDescription>
          </div>
          <Link
            href="/reports?status=active"
            className="inline-flex h-8 items-center gap-1 rounded-md border px-2.5 text-xs font-medium transition-colors hover:bg-muted"
          >
            View All Active
            <ArrowRight className="size-3.5" />
          </Link>
        </CardHeader>

        <CardContent className="p-0">
          {watchlist.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-muted-foreground">
              No active trainees currently flagged for low attendance or zero
              module progress.
            </p>
          ) : (
            <div className="divide-y">
              {watchlist.map((item) => (
                <div
                  key={item.enrollment_id}
                  className="flex flex-col gap-2.5 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/trainees/${item.trainee_id}`}
                        className="font-medium hover:underline"
                      >
                        {item.trainee_name}
                      </Link>
                      <Badge variant="outline" className="font-mono text-xs">
                        {item.trainee_code}
                      </Badge>
                      <span className="text-xs text-muted-foreground">
                        {item.branch_code} · {item.cohort_name}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {item.low_attendance ? (
                      <Badge variant="destructive" className="font-mono text-xs">
                        Attendance: {item.attendance_rate}% ({item.total_sessions}{" "}
                        sessions)
                      </Badge>
                    ) : null}
                    {item.zero_progress ? (
                      <Badge variant="secondary" className="font-mono text-xs">
                        0% Module Progress
                      </Badge>
                    ) : null}
                    <Link
                      href={`/trainees/${item.trainee_id}`}
                      className="inline-flex h-8 items-center gap-1 rounded-md border px-2.5 text-xs font-medium transition-colors hover:bg-muted"
                    >
                      Open Profile
                      <ArrowRight className="size-3.5" />
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export default function DashboardOverviewPage({
  searchParams,
}: {
  searchParams: Promise<{ branch?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl text-sm text-muted-foreground">
          Loading executive dashboard...
        </div>
      }
    >
      <OverviewContent searchParams={searchParams} />
    </Suspense>
  );
}
