"use client";

import { useMemo, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Loader2 } from "lucide-react";
import type {
  DashboardBranchOption,
  PerformanceChartPoint,
  StatusDistributionPoint,
} from "./types";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface CustomTooltipProps {
  active?: boolean;
  label?: string;
  payload?: Array<{
    name?: string;
    value?: number | string;
    color?: string;
  }>;
  suffix?: string;
}

function MinimalTooltip({
  active,
  label,
  payload,
  suffix = "",
}: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;

  return (
    <div className="rounded-md border bg-background px-3 py-2 text-xs">
      {label ? <p className="mb-1 font-semibold">{label}</p> : null}
      <div className="space-y-0.5">
        {payload.map((item, idx) => (
          <div
            key={`${item.name ?? "series"}-${idx}`}
            className="flex items-center justify-between gap-4"
          >
            <span className="text-muted-foreground">{item.name}:</span>
            <span className="font-mono font-semibold tabular-nums">
              {item.value}
              {suffix}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

const STATUS_BAR_COLORS: Record<string, string> = {
  Active: "#0f172a",
  Completed: "#475569",
  "Dropped Out": "#dc2626",
};

export function DashboardBranchFilter({
  branches,
  selectedBranchId,
}: {
  branches: DashboardBranchOption[];
  selectedBranchId: string;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const branchLabels = useMemo(() => {
    const map = new Map<string, string>([["all", "All Branches"]]);
    branches.forEach((b) => map.set(b.id, `${b.name} (${b.code})`));
    return map;
  }, [branches]);

  function handleChange(value: string) {
    startTransition(() => {
      if (value === "all") {
        router.push("/");
      } else {
        router.push(`/?branch=${value}`);
      }
    });
  }

  return (
    <div className="flex items-center gap-2">
      {isPending ? (
        <Loader2 className="size-4 animate-spin text-muted-foreground" />
      ) : null}
      <div className="w-56">
        <Select
          value={selectedBranchId}
          onValueChange={(value) => handleChange(value ?? "all")}
        >
          <SelectTrigger className="h-9 w-full bg-background">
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
    </div>
  );
}

export function DashboardAnalyticsCharts({
  performanceTitle,
  performanceSubtitle,
  performanceData,
  statusData,
}: {
  performanceTitle: string;
  performanceSubtitle: string;
  performanceData: PerformanceChartPoint[];
  statusData: StatusDistributionPoint[];
}) {
  const totalStatusCount = statusData.reduce((acc, s) => acc + s.count, 0);

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
      {/* Chart 1: Branch / Cohort Performance */}
      <Card className="rounded-lg border shadow-none lg:col-span-2">
        <CardHeader className="border-b pb-3">
          <CardTitle className="text-base font-semibold">
            {performanceTitle}
          </CardTitle>
          <CardDescription>{performanceSubtitle}</CardDescription>
        </CardHeader>
        <CardContent className="pt-4">
          {performanceData.length === 0 ? (
            <div className="flex h-72 items-center justify-center rounded-md border border-dashed text-sm text-muted-foreground">
              No enrollment data available for performance comparison yet.
            </div>
          ) : (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <BarChart
                  data={performanceData}
                  margin={{ top: 8, right: 12, left: -12, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis
                    dataKey="name"
                    tick={{ fontSize: 11, fill: "#475569" }}
                    axisLine={{ stroke: "#cbd5e1" }}
                    tickLine={false}
                  />
                  <YAxis
                    domain={[0, 100]}
                    tick={{ fontSize: 11, fill: "#475569" }}
                    axisLine={{ stroke: "#cbd5e1" }}
                    tickLine={false}
                    unit="%"
                  />
                  <Tooltip content={<MinimalTooltip suffix="%" />} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar
                    dataKey="avgAttendance"
                    name="Avg Attendance %"
                    fill="#0f172a"
                    radius={[3, 3, 0, 0]}
                  />
                  <Bar
                    dataKey="avgProgress"
                    name="Avg Progress %"
                    fill="#94a3b8"
                    radius={[3, 3, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Chart 2: Enrollment Status Distribution */}
      <Card className="rounded-lg border shadow-none">
        <CardHeader className="border-b pb-3">
          <CardTitle className="text-base font-semibold">
            Enrollment Status Distribution
          </CardTitle>
          <CardDescription>
            Breakdown across {totalStatusCount} total enrollments
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 pt-4">
          {totalStatusCount === 0 ? (
            <div className="flex h-52 items-center justify-center rounded-md border border-dashed text-sm text-muted-foreground">
              No enrollments recorded yet.
            </div>
          ) : (
            <>
              <div className="h-48 w-full">
                <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                  <BarChart
                    data={statusData}
                    layout="vertical"
                    margin={{ top: 4, right: 16, left: 12, bottom: 4 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="#e2e8f0"
                      horizontal={false}
                    />
                    <XAxis
                      type="number"
                      allowDecimals={false}
                      tick={{ fontSize: 11, fill: "#475569" }}
                      axisLine={{ stroke: "#cbd5e1" }}
                    />
                    <YAxis
                      type="category"
                      dataKey="status"
                      width={86}
                      tick={{ fontSize: 11, fill: "#0f172a" }}
                      axisLine={{ stroke: "#cbd5e1" }}
                      tickLine={false}
                    />
                    <Tooltip content={<MinimalTooltip />} />
                    <Bar
                      dataKey="count"
                      name="Enrollments"
                      radius={[0, 3, 3, 0]}
                    >
                      {statusData.map((entry) => (
                        <Cell
                          key={entry.status}
                          fill={STATUS_BAR_COLORS[entry.status] ?? "#0f172a"}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <div className="space-y-2 border-t pt-3">
                {statusData.map((item) => (
                  <div
                    key={item.status}
                    className="flex items-center justify-between text-xs"
                  >
                    <span className="font-medium text-foreground">
                      {item.status}
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-semibold tabular-nums">
                        {item.count}
                      </span>
                      <Badge variant="outline" className="font-mono text-[11px]">
                        {item.percent}%
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
