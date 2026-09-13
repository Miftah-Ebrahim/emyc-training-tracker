"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Award,
  BookCheck,
  CheckCircle2,
  Loader2,
  Search,
  SlidersHorizontal,
} from "lucide-react";
import { cn } from "cn";
import {
  markEnrollmentCompletedAction,
  saveEnrollmentProgressAction,
} from "@/app/(dashboard)/progress/actions";
import type { EnrollmentStatus, UserRole } from "@/types/database";
import { ProgressBar } from "./progress-bar";
import type {
  EnrollmentProgressRow,
  ProgressBranchOption,
  ProgressCohortOption,
  ProgressModuleItem,
} from "./types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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

function statusBadgeVariant(
  status: EnrollmentStatus
): "default" | "secondary" | "destructive" | "outline" {
  if (status === "active") return "default";
  if (status === "completed") return "secondary";
  return "destructive";
}

interface ModuleDraft {
  is_completed: boolean;
  manually_unchecked: boolean;
  practical_input: string;
  theoretical_input: string;
}

function parseScoreInput(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const num = Number(trimmed);
  return Number.isFinite(num) ? num : NaN;
}

function isValidScoreForModule(raw: string, maxScore: number): boolean {
  const parsed = parseScoreInput(raw);
  return (
    parsed !== null &&
    !Number.isNaN(parsed) &&
    parsed >= 0 &&
    parsed <= maxScore
  );
}

function ModuleProgressDialog({
  open,
  onOpenChange,
  enrollment,
  modules,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  enrollment: EnrollmentProgressRow;
  modules: ProgressModuleItem[];
  onSaved: (message: string) => void;
}) {
  const router = useRouter();
  const [drafts, setDrafts] = useState<Record<string, ModuleDraft>>(() => {
    const initial: Record<string, ModuleDraft> = {};
    for (const mod of modules) {
      const existing = enrollment.modules[mod.id];
      initial[mod.id] = {
        is_completed: existing?.is_completed ?? false,
        manually_unchecked: false,
        practical_input:
          existing?.practical_score !== null &&
          existing?.practical_score !== undefined
            ? String(existing.practical_score)
            : "",
        theoretical_input:
          existing?.theoretical_score !== null &&
          existing?.theoretical_score !== undefined
            ? String(existing.theoretical_score)
            : "",
      };
    }
    return initial;
  });

  const [currentEnrollmentStatus, setCurrentEnrollmentStatus] = useState(
    enrollment.status
  );
  const [formError, setFormError] = useState<string | null>(null);
  const [savedSuccess, setSavedSuccess] = useState<string | null>(null);
  const [isSaving, startSaveTransition] = useTransition();
  const [isCompleting, startCompleteTransition] = useTransition();

  const liveStats = useMemo(() => {
    const total = modules.length;
    if (total === 0) {
      return { completed: 0, total: 0, percent: 0 };
    }
    let completed = 0;
    for (const mod of modules) {
      if (drafts[mod.id]?.is_completed) {
        completed += 1;
      }
    }
    const percent = Math.round((completed / total) * 1000) / 10;
    return { completed, total, percent };
  }, [drafts, modules]);

  function toggleModuleCompleted(moduleId: string, checked: boolean) {
    setSavedSuccess(null);
    setDrafts((prev) => {
      const current = prev[moduleId] ?? {
        is_completed: false,
        manually_unchecked: false,
        practical_input: "",
        theoretical_input: "",
      };
      return {
        ...prev,
        [moduleId]: {
          ...current,
          is_completed: checked,
          manually_unchecked: !checked,
        },
      };
    });
  }

  function updateModuleScore(
    mod: ProgressModuleItem,
    field: "practical_input" | "theoretical_input",
    nextValue: string
  ) {
    setSavedSuccess(null);
    setDrafts((prev) => {
      const current = prev[mod.id] ?? {
        is_completed: false,
        manually_unchecked: false,
        practical_input: "",
        theoretical_input: "",
      };

      const wasEmpty =
        current.practical_input.trim() === "" &&
        current.theoretical_input.trim() === "";
      const maxScore =
        field === "practical_input"
          ? mod.max_practical_score
          : mod.max_theoretical_score;
      const shouldAutoComplete =
        wasEmpty &&
        !current.is_completed &&
        !current.manually_unchecked &&
        isValidScoreForModule(nextValue, maxScore);

      return {
        ...prev,
        [mod.id]: {
          ...current,
          [field]: nextValue,
          is_completed: shouldAutoComplete ? true : current.is_completed,
        },
      };
    });
  }

  function handleSave() {
    setFormError(null);
    setSavedSuccess(null);

    const payloadModules: {
      module_id: string;
      is_completed: boolean;
      practical_score: number | null;
      theoretical_score: number | null;
    }[] = [];

    for (const mod of modules) {
      const d = drafts[mod.id] ?? {
        is_completed: false,
        practical_input: "",
        theoretical_input: "",
      };
      const practical = parseScoreInput(d.practical_input);
      const theoretical = parseScoreInput(d.theoretical_input);

      if (
        practical !== null &&
        (Number.isNaN(practical) ||
          practical < 0 ||
          practical > mod.max_practical_score)
      ) {
        setFormError(
          `Practical score for M${mod.sort_order} "${mod.title}" must be between 0 and ${mod.max_practical_score}.`
        );
        return;
      }

      if (
        theoretical !== null &&
        (Number.isNaN(theoretical) ||
          theoretical < 0 ||
          theoretical > mod.max_theoretical_score)
      ) {
        setFormError(
          `Theoretical score for M${mod.sort_order} "${mod.title}" must be between 0 and ${mod.max_theoretical_score}.`
        );
        return;
      }

      payloadModules.push({
        module_id: mod.id,
        is_completed: d.is_completed,
        practical_score: practical,
        theoretical_score: theoretical,
      });
    }

    startSaveTransition(async () => {
      const result = await saveEnrollmentProgressAction({
        enrollment_id: enrollment.enrollment_id,
        modules: payloadModules,
      });

      if (!result.ok) {
        setFormError(result.error);
        return;
      }

      router.refresh();
      if (liveStats.percent === 100 && currentEnrollmentStatus === "active") {
        setSavedSuccess(
          "Progress saved at 100%. You can mark this trainee Completed below."
        );
      } else {
        onSaved(`Updated module progress for ${enrollment.full_name}.`);
        onOpenChange(false);
      }
    });
  }

  function handleMarkCompleted() {
    setFormError(null);
    startCompleteTransition(async () => {
      const result = await markEnrollmentCompletedAction({
        enrollment_id: enrollment.enrollment_id,
      });

      if (!result.ok) {
        setFormError(result.error);
        return;
      }

      setCurrentEnrollmentStatus("completed");
      router.refresh();
      onSaved(`${enrollment.full_name} marked as Completed.`);
      onOpenChange(false);
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            Module Progress — {enrollment.full_name}
          </DialogTitle>
          <DialogDescription>
            {enrollment.trainee_code} · Mark completed modules and record
            practical/theoretical scores.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Live Progress Preview */}
          <div className="space-y-2 rounded-md border bg-muted/30 p-3">
            <div className="flex items-center justify-between text-xs font-medium">
              <span>Course Completion Progress</span>
              <span className="font-mono tabular-nums">
                {liveStats.percent}% · {liveStats.completed}/{liveStats.total}{" "}
                modules
              </span>
            </div>
            <ProgressBar percent={liveStats.percent} />
          </div>

          {formError ? (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
            >
              <AlertCircle className="mt-0.5 size-4 shrink-0" />
              <span>{formError}</span>
            </div>
          ) : null}

          {savedSuccess ? (
            <div
              role="status"
              className="flex items-center gap-2 rounded-md border border-foreground/20 bg-background px-3 py-2 text-sm font-medium"
            >
              <CheckCircle2 className="size-4 shrink-0 text-emerald-700" />
              <span>{savedSuccess}</span>
            </div>
          ) : null}

          {liveStats.percent === 100 &&
          liveStats.total > 0 &&
          currentEnrollmentStatus === "active" ? (
            <div className="flex flex-col gap-2.5 rounded-md border border-foreground/25 bg-muted/30 p-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2 text-sm">
                <Award className="size-4 shrink-0 text-foreground" />
                <span>
                  All modules are completed (100%). Ready to finalize enrollment.
                </span>
              </div>
              <Button
                type="button"
                size="sm"
                onClick={handleMarkCompleted}
                disabled={isCompleting || isSaving}
                className="gap-1.5"
              >
                {isCompleting ? (
                  <>
                    <Loader2 className="size-3.5 animate-spin" />
                    Completing...
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="size-3.5" />
                    Mark Trainee Completed
                  </>
                )}
              </Button>
            </div>
          ) : null}

          {modules.length === 0 ? (
            <p className="rounded-md border border-dashed py-6 text-center text-sm text-muted-foreground">
              This course has no modules defined yet. Add modules in the Super
              Admin Console.
            </p>
          ) : (
            <div className="space-y-3">
              {modules.map((mod) => {
                const d = drafts[mod.id] ?? {
                  is_completed: false,
                  manually_unchecked: false,
                  practical_input: "",
                  theoretical_input: "",
                };

                return (
                  <div
                    key={mod.id}
                    className={cn(
                      "space-y-3 rounded-md border p-3.5 transition-colors",
                      d.is_completed ? "border-foreground/30 bg-muted/20" : ""
                    )}
                  >
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                      <div className="text-sm font-medium">
                        <span className="mr-1.5 font-mono text-xs text-muted-foreground">
                          M{mod.sort_order}
                        </span>
                        {mod.title}
                      </div>

                      <label
                        className={cn(
                          "inline-flex min-h-9 shrink-0 cursor-pointer select-none items-center justify-center gap-2 rounded-md border px-3 text-xs font-semibold transition-colors",
                          d.is_completed
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-input bg-background text-foreground hover:bg-muted"
                        )}
                      >
                        <input
                          type="checkbox"
                          checked={d.is_completed}
                          onChange={(e) =>
                            toggleModuleCompleted(mod.id, e.target.checked)
                          }
                          aria-label={`Mark M${mod.sort_order} ${mod.title} as completed`}
                          className="size-4 accent-current"
                        />
                        <span>
                          {d.is_completed ? "Completed" : "Mark Completed"}
                        </span>
                      </label>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div className="space-y-1">
                        <Label
                          htmlFor={`prac-${mod.id}`}
                          className="text-xs text-muted-foreground"
                        >
                          Practical Score (0 – {mod.max_practical_score})
                        </Label>
                        <Input
                          id={`prac-${mod.id}`}
                          type="number"
                          step="0.01"
                          min={0}
                          max={mod.max_practical_score}
                          placeholder="Not graded"
                          value={d.practical_input}
                          onChange={(e) =>
                            updateModuleScore(
                              mod,
                              "practical_input",
                              e.target.value
                            )
                          }
                          className="h-10"
                        />
                      </div>

                      <div className="space-y-1">
                        <Label
                          htmlFor={`theo-${mod.id}`}
                          className="text-xs text-muted-foreground"
                        >
                          Theoretical Score (0 – {mod.max_theoretical_score})
                        </Label>
                        <Input
                          id={`theo-${mod.id}`}
                          type="number"
                          step="0.01"
                          min={0}
                          max={mod.max_theoretical_score}
                          placeholder="Not graded"
                          value={d.theoretical_input}
                          onChange={(e) =>
                            updateModuleScore(
                              mod,
                              "theoretical_input",
                              e.target.value
                            )
                          }
                          className="h-10"
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            Close
          </Button>
          <Button
            type="button"
            onClick={handleSave}
            disabled={isSaving || isCompleting || modules.length === 0}
          >
            {isSaving ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                Saving...
              </>
            ) : (
              "Save Module Progress"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function ProgressWorkspace({
  userRole,
  branches,
  cohorts,
  selectedBranchId,
  selectedCohortId,
  enrollments,
}: {
  userRole: UserRole;
  branches: ProgressBranchOption[];
  cohorts: ProgressCohortOption[];
  selectedBranchId: string;
  selectedCohortId: string;
  enrollments: EnrollmentProgressRow[];
}) {
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState("");
  const [editingEnrollmentId, setEditingEnrollmentId] = useState<string | null>(
    null
  );
  const [savedBanner, setSavedBanner] = useState<string | null>(null);
  const [isNavigating, startNavTransition] = useTransition();

  const editingEnrollment = useMemo(
    () =>
      editingEnrollmentId
        ? (enrollments.find((e) => e.enrollment_id === editingEnrollmentId) ??
          null)
        : null,
    [editingEnrollmentId, enrollments]
  );

  const branchLabels = useMemo(() => {
    const map = new Map<string, string>([["all", "All Branches"]]);
    branches.forEach((b) => map.set(b.id, `${b.name} (${b.code})`));
    return map;
  }, [branches]);

  const filteredCohorts = useMemo(() => {
    if (userRole === "trainer" || selectedBranchId === "all") {
      return cohorts;
    }
    return cohorts.filter((c) => c.branch_id === selectedBranchId);
  }, [cohorts, selectedBranchId, userRole]);

  const cohortLabels = useMemo(
    () =>
      new Map(
        filteredCohorts.map((c) => [
          c.id,
          `${c.course_title} · ${c.name} (${c.branch_code})`,
        ])
      ),
    [filteredCohorts]
  );

  const selectedCohort = useMemo(
    () => cohorts.find((c) => c.id === selectedCohortId) ?? null,
    [cohorts, selectedCohortId]
  );

  const filteredEnrollments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return enrollments;
    return enrollments.filter(
      (e) =>
        e.full_name.toLowerCase().includes(q) ||
        e.trainee_code.toLowerCase().includes(q)
    );
  }, [enrollments, searchQuery]);

  function navigateTo(params: { branch?: string; cohort?: string }) {
    setSavedBanner(null);
    const nextBranch = params.branch ?? selectedBranchId;
    const nextCohort = params.cohort ?? selectedCohortId;

    const query = new URLSearchParams();
    if (userRole === "super_admin" && nextBranch && nextBranch !== "all") {
      query.set("branch", nextBranch);
    }
    if (nextCohort) {
      query.set("cohort", nextCohort);
    }

    startNavTransition(() => {
      router.push(`/progress?${query.toString()}`);
    });
  }

  function handleBranchChange(branchId: string) {
    const cohortsInBranch =
      branchId === "all"
        ? cohorts
        : cohorts.filter((c) => c.branch_id === branchId);
    navigateTo({ branch: branchId, cohort: cohortsInBranch[0]?.id ?? "" });
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-col gap-2 border-b pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Module Progress &amp; Scoring
          </h1>
          <p className="text-sm text-muted-foreground">
            Track ordered module completion and Practical / Theoretical scores.
          </p>
        </div>
        {isNavigating ? (
          <Badge variant="outline" className="w-fit gap-1.5">
            <Loader2 className="size-3.5 animate-spin" />
            Loading cohort...
          </Badge>
        ) : null}
      </div>

      {/* Filter Bar */}
      <div
        className={cn(
          "grid grid-cols-1 gap-3 rounded-lg border bg-background p-4",
          userRole === "super_admin" ? "sm:grid-cols-3" : "sm:grid-cols-2"
        )}
      >
        {userRole === "super_admin" ? (
          <div className="space-y-1.5">
            <Label>Branch</Label>
            <Select
              value={selectedBranchId}
              onValueChange={(value) => handleBranchChange(value ?? "all")}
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
          <Label>Cohort</Label>
          <Select
            value={selectedCohortId}
            onValueChange={(value) => {
              if (value) navigateTo({ cohort: value });
            }}
            disabled={filteredCohorts.length === 0}
          >
            <SelectTrigger className="h-10 w-full">
              <SelectValue>
                {(value: string | null) =>
                  value
                    ? cohortLabels.get(value) ?? "Select cohort"
                    : "No active cohorts"
                }
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              {filteredCohorts.map((c) => (
                <SelectItem key={c.id} value={c.id}>
                  {c.course_title} · {c.name} ({c.branch_code})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="progress-search">Search Trainee</Label>
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="progress-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Name or EMYC ID..."
              className="h-10 pl-9"
            />
          </div>
        </div>
      </div>

      {savedBanner ? (
        <div
          role="status"
          className="flex items-center gap-2 rounded-md border border-foreground/20 bg-background px-4 py-3 text-sm font-medium"
        >
          <CheckCircle2 className="size-4 shrink-0 text-emerald-700" />
          <span>{savedBanner}</span>
        </div>
      ) : null}

      {/* Cohort Module Legend Strip */}
      {selectedCohort ? (
        <Card className="rounded-lg border shadow-none">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm font-semibold">
              <BookCheck className="size-4 text-muted-foreground" />
              Course Modules — {selectedCohort.course_title} (
              {selectedCohort.modules.length})
            </CardTitle>
            <CardDescription>
              Max Practical / Theoretical scores per module
            </CardDescription>
          </CardHeader>
          <CardContent>
            {selectedCohort.modules.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                No modules configured for this course yet.
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {selectedCohort.modules.map((mod) => (
                  <div
                    key={mod.id}
                    className="rounded-md border bg-muted/30 px-2.5 py-1.5 text-xs"
                  >
                    <span className="font-mono font-semibold">
                      M{mod.sort_order}
                    </span>{" "}
                    <span className="font-medium">{mod.title}</span>{" "}
                    <span className="font-mono text-muted-foreground">
                      (P:{mod.max_practical_score} / T:
                      {mod.max_theoretical_score})
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      ) : null}

      {!selectedCohort ? (
        <Card className="rounded-lg border shadow-none">
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            No active cohorts available.
          </CardContent>
        </Card>
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden rounded-lg border bg-background md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Trainee</TableHead>
                  <TableHead>Unique ID</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="min-w-48">Progress</TableHead>
                  <TableHead>Avg Practical</TableHead>
                  <TableHead>Avg Theory</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredEnrollments.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={7}
                      className="py-10 text-center text-muted-foreground"
                    >
                      No enrollments match the current selection.
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredEnrollments.map((row) => (
                    <TableRow key={row.enrollment_id}>
                      <TableCell className="font-medium">
                        <Link
                          href={`/trainees/${row.trainee_id}`}
                          className="hover:underline"
                        >
                          {row.full_name}
                        </Link>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="font-mono text-xs">
                          {row.trainee_code}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant={statusBadgeVariant(row.status)}>
                          {STATUS_LABELS[row.status]}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                            <span>{row.progress_percent}%</span>
                            <span className="text-muted-foreground">
                              {row.completed_modules}/{row.total_modules}
                            </span>
                          </div>
                          <ProgressBar percent={row.progress_percent} />
                          {selectedCohort.modules.length > 0 ? (
                            <div className="flex flex-wrap gap-1 pt-0.5">
                              {selectedCohort.modules.map((mod) => {
                                const done = Boolean(
                                  row.modules[mod.id]?.is_completed
                                );
                                return (
                                  <span
                                    key={mod.id}
                                    title={`${mod.title}: ${
                                      done ? "Completed" : "Pending"
                                    }`}
                                    className={cn(
                                      "inline-flex items-center rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold leading-none",
                                      done
                                        ? "border-primary bg-primary text-primary-foreground"
                                        : "border-border bg-background text-muted-foreground"
                                    )}
                                  >
                                    M{mod.sort_order}
                                  </span>
                                );
                              })}
                            </div>
                          ) : null}
                        </div>
                      </TableCell>
                      <TableCell className="font-mono text-xs tabular-nums">
                        {row.avg_practical_score !== null
                          ? row.avg_practical_score
                          : "—"}
                      </TableCell>
                      <TableCell className="font-mono text-xs tabular-nums">
                        {row.avg_theoretical_score !== null
                          ? row.avg_theoretical_score
                          : "—"}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          {row.status === "completed" ? (
                            <Link
                              href={`/certificates/${row.enrollment_id}`}
                              className="inline-flex h-8 items-center gap-1.5 rounded-md border bg-background px-2.5 text-xs font-medium transition-colors hover:bg-muted"
                            >
                              <Award className="size-3.5" />
                              View Certificate
                            </Link>
                          ) : null}
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() =>
                              setEditingEnrollmentId(row.enrollment_id)
                            }
                            className="gap-1.5"
                          >
                            <SlidersHorizontal className="size-3.5" />
                            Update Progress &amp; Scores
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>

          {/* Mobile Cards */}
          <div className="space-y-3 md:hidden">
            {filteredEnrollments.length === 0 ? (
              <Card className="rounded-lg border shadow-none">
                <CardContent className="py-8 text-center text-sm text-muted-foreground">
                  No enrollments match the current selection.
                </CardContent>
              </Card>
            ) : (
              filteredEnrollments.map((row) => (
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
                          {row.full_name}
                        </Link>
                        <p className="font-mono text-xs text-muted-foreground">
                          {row.trainee_code}
                        </p>
                      </div>
                      <Badge variant={statusBadgeVariant(row.status)}>
                        {STATUS_LABELS[row.status]}
                      </Badge>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                        <span>Progress: {row.progress_percent}%</span>
                        <span className="text-muted-foreground">
                          {row.completed_modules}/{row.total_modules} modules
                        </span>
                      </div>
                      <ProgressBar percent={row.progress_percent} />
                      {selectedCohort.modules.length > 0 ? (
                        <div className="flex flex-wrap gap-1 pt-0.5">
                          {selectedCohort.modules.map((mod) => {
                            const done = Boolean(
                              row.modules[mod.id]?.is_completed
                            );
                            return (
                              <span
                                key={mod.id}
                                title={`${mod.title}: ${
                                  done ? "Completed" : "Pending"
                                }`}
                                className={cn(
                                  "inline-flex items-center rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold leading-none",
                                  done
                                    ? "border-primary bg-primary text-primary-foreground"
                                    : "border-border bg-background text-muted-foreground"
                                )}
                              >
                                M{mod.sort_order}
                              </span>
                            );
                          })}
                        </div>
                      ) : null}
                    </div>

                    <div className="grid grid-cols-2 gap-2 border-t pt-2.5 text-xs">
                      <div>
                        <span className="text-muted-foreground">
                          Avg Practical:{" "}
                        </span>
                        <span className="font-mono font-semibold">
                          {row.avg_practical_score ?? "—"}
                        </span>
                      </div>
                      <div className="text-right">
                        <span className="text-muted-foreground">
                          Avg Theory:{" "}
                        </span>
                        <span className="font-mono font-semibold">
                          {row.avg_theoretical_score ?? "—"}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-col gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() =>
                          setEditingEnrollmentId(row.enrollment_id)
                        }
                        className="h-10 w-full gap-2"
                      >
                        <SlidersHorizontal className="size-4" />
                        Update Progress &amp; Scores
                      </Button>
                      {row.status === "completed" ? (
                        <Link
                          href={`/certificates/${row.enrollment_id}`}
                          className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-md border bg-background text-sm font-medium transition-colors hover:bg-muted"
                        >
                          <Award className="size-4" />
                          View Certificate
                        </Link>
                      ) : null}
                    </div>
                  </CardContent>
                </Card>
              ))
            )}
          </div>
        </>
      )}

      {editingEnrollment && selectedCohort ? (
        <ModuleProgressDialog
          key={editingEnrollment.enrollment_id}
          open={Boolean(editingEnrollment)}
          onOpenChange={(open) => {
            if (!open) setEditingEnrollmentId(null);
          }}
          enrollment={editingEnrollment}
          modules={selectedCohort.modules}
          onSaved={(msg) => setSavedBanner(msg)}
        />
      ) : null}
    </div>
  );
}
