"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Phone,
  Search,
  X,
} from "lucide-react";
import type { EnrollmentStatus, Tables, UserRole } from "@/types/database";
import { RegisterTraineeDialog } from "./register-trainee-dialog";
import { TraineeAvatar } from "./trainee-avatar";
import type {
  BranchOption,
  CohortOption,
  TraineeDirectoryItem,
} from "./types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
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
  unenrolled: "Unenrolled",
};

function statusBadgeVariant(
  status: EnrollmentStatus
): "default" | "secondary" | "destructive" | "outline" {
  if (status === "active") return "default";
  if (status === "completed") return "secondary";
  return "destructive";
}

export function TraineesDirectory({
  userRole,
  userBranch,
  branches,
  cohorts,
  trainees,
}: {
  userRole: UserRole;
  userBranch: BranchOption | null;
  branches: BranchOption[];
  cohorts: CohortOption[];
  trainees: TraineeDirectoryItem[];
}) {
  const [searchQuery, setSearchQuery] = useState("");
  const [branchFilter, setBranchFilter] = useState<string>("all");
  const [cohortFilter, setCohortFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [createdBanner, setCreatedBanner] = useState<{
    trainee: Tables<"trainees">;
    photoWarning?: string;
  } | null>(null);

  const branchLabels = useMemo(() => {
    const map = new Map<string, string>([["all", "All Branches"]]);
    branches.forEach((b) => map.set(b.id, `${b.name} (${b.code})`));
    return map;
  }, [branches]);

  const availableCohorts = useMemo(() => {
    if (userRole === "trainer" || branchFilter === "all") {
      return cohorts;
    }
    return cohorts.filter((c) => c.branch_id === branchFilter);
  }, [branchFilter, cohorts, userRole]);

  const cohortLabels = useMemo(() => {
    const map = new Map<string, string>([["all", "All Cohorts"]]);
    availableCohorts.forEach((c) =>
      map.set(c.id, `${c.name} — ${c.course_title}`)
    );
    return map;
  }, [availableCohorts]);

  const filteredTrainees = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return trainees.filter((trainee) => {
      if (q) {
        const matchesQuery =
          trainee.full_name.toLowerCase().includes(q) ||
          trainee.trainee_code.toLowerCase().includes(q) ||
          trainee.phone.toLowerCase().includes(q);
        if (!matchesQuery) return false;
      }

      if (
        userRole === "super_admin" &&
        branchFilter !== "all" &&
        trainee.branch_id !== branchFilter
      ) {
        return false;
      }

      if (
        cohortFilter !== "all" &&
        !trainee.enrolledCohortIds.includes(cohortFilter)
      ) {
        return false;
      }

      if (statusFilter !== "all") {
        if (statusFilter === "unenrolled") {
          if (trainee.latestEnrollment !== null) return false;
        } else if (trainee.latestEnrollment?.status !== statusFilter) {
          return false;
        }
      }

      return true;
    });
  }, [branchFilter, cohortFilter, searchQuery, statusFilter, trainees, userRole]);

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <div className="flex flex-col gap-3 border-b pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Trainee Directory
          </h1>
          <p className="text-sm text-muted-foreground">
            {userRole === "super_admin"
              ? "Search, register, and manage trainees across all branches."
              : userBranch
                ? `Trainees registered at ${userBranch.name} (${userBranch.code}).`
                : "No branch assigned to your trainer account."}
          </p>
        </div>

        <RegisterTraineeDialog
          userRole={userRole}
          userBranch={userBranch}
          branches={branches}
          cohorts={cohorts}
          onCreated={(trainee, photoWarning) =>
            setCreatedBanner({ trainee, photoWarning })
          }
        />
      </div>

      {createdBanner ? (
        <div
          role="status"
          className="flex flex-col gap-3 rounded-lg border border-foreground/20 bg-background p-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-3">
            <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-foreground" />
            <div className="space-y-1">
              <p className="text-sm font-semibold">
                Trainee registered: {createdBanner.trainee.full_name}
              </p>
              <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                <span>Unique ID:</span>
                <Badge variant="outline" className="font-mono text-xs">
                  {createdBanner.trainee.trainee_code}
                </Badge>
              </div>
              {createdBanner.photoWarning ? (
                <p className="flex items-center gap-1.5 text-xs text-destructive">
                  <AlertTriangle className="size-3.5 shrink-0" />
                  <span>{createdBanner.photoWarning}</span>
                </p>
              ) : null}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href={`/trainees/${createdBanner.trainee.id}`}
              className="inline-flex h-9 items-center gap-1.5 rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
            >
              Open Profile
              <ArrowRight className="size-4" />
            </Link>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label="Dismiss notification"
              onClick={() => setCreatedBanner(null)}
            >
              <X className="size-4" />
            </Button>
          </div>
        </div>
      ) : null}

      {/* Search & Filters */}
      <div className="grid grid-cols-1 gap-3 rounded-lg border bg-background p-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="relative sm:col-span-2 lg:col-span-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Name, EMYC ID, or phone..."
            className="h-10 pl-9"
            aria-label="Search trainees"
          />
        </div>

        {userRole === "super_admin" ? (
          <Select
            value={branchFilter}
            onValueChange={(value) => {
              setBranchFilter(value ?? "all");
              setCohortFilter("all");
            }}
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
        ) : null}

        <Select
          value={cohortFilter}
          onValueChange={(value) => setCohortFilter(value ?? "all")}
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
            {availableCohorts.map((c) => (
              <SelectItem key={c.id} value={c.id}>
                {c.name} — {c.course_title}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select
          value={statusFilter}
          onValueChange={(value) => setStatusFilter(value ?? "all")}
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
            <SelectItem value="unenrolled">Unenrolled</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span>
          Showing {filteredTrainees.length} of {trainees.length} trainees
        </span>
      </div>

      {/* Desktop Table */}
      <div className="hidden rounded-lg border bg-background md:block">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Trainee</TableHead>
              <TableHead>Unique ID</TableHead>
              <TableHead>Branch</TableHead>
              <TableHead>Course / Cohort</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Phone</TableHead>
              <TableHead className="text-right">Profile</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredTrainees.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={7}
                  className="py-10 text-center text-muted-foreground"
                >
                  No trainees match the current filters.
                </TableCell>
              </TableRow>
            ) : (
              filteredTrainees.map((trainee) => (
                <TableRow key={trainee.id}>
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <TraineeAvatar
                        name={trainee.full_name}
                        signedUrl={trainee.signedPhotoUrl}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <Link
                          href={`/trainees/${trainee.id}`}
                          className="font-medium hover:underline"
                        >
                          {trainee.full_name}
                        </Link>
                        <p className="text-xs capitalize text-muted-foreground">
                          {trainee.gender} · {trainee.age} yrs
                        </p>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline" className="font-mono text-xs">
                      {trainee.trainee_code}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {trainee.branch
                      ? `${trainee.branch.name} (${trainee.branch.code})`
                      : "—"}
                  </TableCell>
                  <TableCell>
                    {trainee.latestEnrollment ? (
                      <div className="min-w-0">
                        <p className="truncate font-medium">
                          {trainee.latestEnrollment.course_title}
                        </p>
                        <p className="truncate text-xs text-muted-foreground">
                          {trainee.latestEnrollment.cohort_name}
                        </p>
                      </div>
                    ) : (
                      <span className="text-muted-foreground">Unenrolled</span>
                    )}
                  </TableCell>
                  <TableCell>
                    {trainee.latestEnrollment ? (
                      <Badge
                        variant={statusBadgeVariant(
                          trainee.latestEnrollment.status
                        )}
                      >
                        {STATUS_LABELS[trainee.latestEnrollment.status]}
                      </Badge>
                    ) : (
                      <Badge variant="outline">Unenrolled</Badge>
                    )}
                  </TableCell>
                  <TableCell className="font-mono text-xs text-muted-foreground">
                    {trainee.phone}
                  </TableCell>
                  <TableCell className="text-right">
                    <Link
                      href={`/trainees/${trainee.id}`}
                      className="inline-flex h-8 items-center gap-1 rounded-md border px-2.5 text-xs font-medium transition-colors hover:bg-muted"
                    >
                      Open
                      <ArrowRight className="size-3.5" />
                    </Link>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {/* Mobile Card List */}
      <div className="space-y-3 md:hidden">
        {filteredTrainees.length === 0 ? (
          <Card className="rounded-lg border shadow-none">
            <CardContent className="py-8 text-center text-sm text-muted-foreground">
              No trainees match the current filters.
            </CardContent>
          </Card>
        ) : (
          filteredTrainees.map((trainee) => (
            <Link
              key={trainee.id}
              href={`/trainees/${trainee.id}`}
              className="block"
            >
              <Card className="rounded-lg border shadow-none transition-colors hover:border-foreground/40">
                <CardContent className="space-y-3 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <TraineeAvatar
                        name={trainee.full_name}
                        signedUrl={trainee.signedPhotoUrl}
                        size="md"
                      />
                      <div className="min-w-0">
                        <p className="truncate font-semibold">
                          {trainee.full_name}
                        </p>
                        <p className="font-mono text-xs text-muted-foreground">
                          {trainee.trainee_code}
                        </p>
                      </div>
                    </div>
                    {trainee.latestEnrollment ? (
                      <Badge
                        variant={statusBadgeVariant(
                          trainee.latestEnrollment.status
                        )}
                      >
                        {STATUS_LABELS[trainee.latestEnrollment.status]}
                      </Badge>
                    ) : (
                      <Badge variant="outline">Unenrolled</Badge>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2 border-t pt-2.5 text-xs text-muted-foreground">
                    <div className="flex items-center gap-1.5">
                      <Phone className="size-3.5 shrink-0" />
                      <span className="truncate font-mono">{trainee.phone}</span>
                    </div>
                    <div className="truncate text-right">
                      {trainee.branch
                        ? `${trainee.branch.name} (${trainee.branch.code})`
                        : "—"}
                    </div>
                    <div className="col-span-2 truncate">
                      {trainee.latestEnrollment
                        ? `${trainee.latestEnrollment.course_title} · ${trainee.latestEnrollment.cohort_name}`
                        : "Not enrolled in any cohort"}
                    </div>
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))
        )}
      </div>
    </div>
  );
}
