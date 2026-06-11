"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  AlertCircle,
  Check,
  Copy,
  Loader2,
  Pencil,
  Plus,
} from "lucide-react";
import {
  createCohortAction,
  toggleCohortActiveAction,
  toggleCohortFeedbackAction,
  updateCohortAction,
} from "@/app/(dashboard)/admin/actions";
import {
  cohortFormSchema,
  type CohortFormInput,
} from "@/lib/validations/admin";
import type {
  BranchRow,
  CohortWithRelations,
  CourseWithModules,
} from "./types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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

export function CohortsTab({
  cohorts,
  branches,
  courses,
}: {
  cohorts: CohortWithRelations[];
  branches: BranchRow[];
  courses: CourseWithModules[];
}) {
  const router = useRouter();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingCohort, setEditingCohort] =
    useState<CohortWithRelations | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [isMutating, startMutation] = useTransition();

  const branchLabels = useMemo(
    () => new Map(branches.map((b) => [b.id, `${b.name} (${b.code})`])),
    [branches]
  );

  const courseLabels = useMemo(
    () => new Map(courses.map((c) => [c.id, `${c.title} (${c.code})`])),
    [courses]
  );

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<CohortFormInput>({
    resolver: zodResolver(cohortFormSchema),
    defaultValues: {
      branch_id: "",
      course_id: "",
      name: "",
      start_date: "",
      end_date: "",
      is_feedback_open: true,
      is_active: true,
    },
  });

  const branchIdValue = watch("branch_id");
  const courseIdValue = watch("course_id");
  const isFeedbackOpenValue = watch("is_feedback_open");
  const isActiveValue = watch("is_active");

  function openCreateDialog() {
    setEditingCohort(null);
    setServerError(null);
    const defaultBranchId =
      branches.find((b) => b.is_active)?.id ?? branches[0]?.id ?? "";
    const defaultCourseId =
      courses.find((c) => c.is_active)?.id ?? courses[0]?.id ?? "";
    reset({
      branch_id: defaultBranchId,
      course_id: defaultCourseId,
      name: "",
      start_date: "",
      end_date: "",
      is_feedback_open: true,
      is_active: true,
    });
    setDialogOpen(true);
  }

  function openEditDialog(cohort: CohortWithRelations) {
    setEditingCohort(cohort);
    setServerError(null);
    reset({
      branch_id: cohort.branch_id,
      course_id: cohort.course_id,
      name: cohort.name,
      start_date: cohort.start_date,
      end_date: cohort.end_date,
      is_feedback_open: cohort.is_feedback_open,
      is_active: cohort.is_active,
    });
    setDialogOpen(true);
  }

  async function onSubmit(values: CohortFormInput) {
    setServerError(null);
    const result = editingCohort
      ? await updateCohortAction({ ...values, id: editingCohort.id })
      : await createCohortAction(values);

    if (!result.ok) {
      setServerError(result.error);
      return;
    }

    setDialogOpen(false);
    router.refresh();
  }

  function handleToggleFeedback(cohort: CohortWithRelations) {
    setActionError(null);
    startMutation(async () => {
      const result = await toggleCohortFeedbackAction({
        id: cohort.id,
        value: !cohort.is_feedback_open,
      });
      if (!result.ok) {
        setActionError(result.error);
        return;
      }
      router.refresh();
    });
  }

  function handleToggleActive(cohort: CohortWithRelations) {
    setActionError(null);
    startMutation(async () => {
      const result = await toggleCohortActiveAction({
        id: cohort.id,
        value: !cohort.is_active,
      });
      if (!result.ok) {
        setActionError(result.error);
        return;
      }
      router.refresh();
    });
  }

  async function handleCopyFeedbackLink(cohort: CohortWithRelations) {
    const url = `${window.location.origin}/feedback/${cohort.feedback_token}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(cohort.id);
      setTimeout(() => {
        setCopiedId((current) => (current === cohort.id ? null : current));
      }, 2000);
    } catch {
      setActionError("Could not copy feedback link to clipboard.");
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">Cohorts</h2>
          <p className="text-sm text-muted-foreground">
            Schedule course deliveries per branch and manage public feedback
            links.
          </p>
        </div>
        <Button
          onClick={openCreateDialog}
          className="h-10 gap-2"
          disabled={branches.length === 0 || courses.length === 0}
        >
          <Plus className="size-4" />
          Add Cohort
        </Button>
      </div>

      {branches.length === 0 || courses.length === 0 ? (
        <p className="rounded-md border border-dashed px-3 py-2 text-xs text-muted-foreground">
          Create at least one branch and one course before adding a cohort.
        </p>
      ) : null}

      {actionError ? (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
        >
          <AlertCircle className="size-4 shrink-0" />
          <span>{actionError}</span>
        </div>
      ) : null}

      <div className="rounded-lg border bg-background">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Cohort Name</TableHead>
              <TableHead>Branch</TableHead>
              <TableHead>Course</TableHead>
              <TableHead>Dates (GC)</TableHead>
              <TableHead>Feedback</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {cohorts.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={7}
                  className="py-8 text-center text-muted-foreground"
                >
                  No cohorts created yet.
                </TableCell>
              </TableRow>
            ) : (
              cohorts.map((cohort) => (
                <TableRow key={cohort.id}>
                  <TableCell className="font-medium">{cohort.name}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {cohort.branch
                      ? `${cohort.branch.name} (${cohort.branch.code})`
                      : "—"}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {cohort.course
                      ? `${cohort.course.title} (${cohort.course.code})`
                      : "—"}
                  </TableCell>
                  <TableCell className="font-mono text-xs tabular-nums text-muted-foreground">
                    {cohort.start_date} – {cohort.end_date}
                  </TableCell>
                  <TableCell>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-7 px-2"
                      disabled={isMutating}
                      onClick={() => handleToggleFeedback(cohort)}
                    >
                      <Badge
                        variant={
                          cohort.is_feedback_open ? "default" : "secondary"
                        }
                      >
                        {cohort.is_feedback_open ? "Open" : "Closed"}
                      </Badge>
                    </Button>
                  </TableCell>
                  <TableCell>
                    <Badge variant={cohort.is_active ? "default" : "secondary"}>
                      {cohort.is_active ? "Active" : "Inactive"}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => handleCopyFeedbackLink(cohort)}
                      >
                        {copiedId === cohort.id ? (
                          <>
                            <Check className="size-3.5" />
                            Copied
                          </>
                        ) : (
                          <>
                            <Copy className="size-3.5" />
                            Copy Feedback Link
                          </>
                        )}
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => openEditDialog(cohort)}
                      >
                        <Pencil className="size-3.5" />
                        Edit
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={isMutating}
                        onClick={() => handleToggleActive(cohort)}
                      >
                        {cohort.is_active ? "Deactivate" : "Activate"}
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editingCohort ? "Edit Cohort" : "Create Cohort"}
            </DialogTitle>
            <DialogDescription>
              Assign a branch, course, and Gregorian calendar schedule.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            {serverError ? (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
              >
                <AlertCircle className="mt-0.5 size-4 shrink-0" />
                <span>{serverError}</span>
              </div>
            ) : null}

            <div className="space-y-1.5">
              <Label htmlFor="cohort-name">Cohort Name</Label>
              <Input
                id="cohort-name"
                placeholder="Batch 2026-Q1"
                {...register("name")}
              />
              {errors.name ? (
                <p className="text-xs text-destructive">
                  {errors.name.message}
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <Label>Branch</Label>
              <Select
                value={branchIdValue}
                onValueChange={(value) =>
                  setValue("branch_id", value ?? "", { shouldValidate: true })
                }
              >
                <SelectTrigger className="w-full">
                  <SelectValue>
                    {(value: string | null) =>
                      value
                        ? branchLabels.get(value) ?? "Select branch"
                        : "Select branch"
                    }
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {branches.map((b) => (
                    <SelectItem key={b.id} value={b.id}>
                      {b.name} ({b.code})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {errors.branch_id ? (
                <p className="text-xs text-destructive">
                  {errors.branch_id.message}
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <Label>Course</Label>
              <Select
                value={courseIdValue}
                onValueChange={(value) =>
                  setValue("course_id", value ?? "", { shouldValidate: true })
                }
              >
                <SelectTrigger className="w-full">
                  <SelectValue>
                    {(value: string | null) =>
                      value
                        ? courseLabels.get(value) ?? "Select course"
                        : "Select course"
                    }
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {courses.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.title} ({c.code})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {errors.course_id ? (
                <p className="text-xs text-destructive">
                  {errors.course_id.message}
                </p>
              ) : null}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="cohort-start">Start Date</Label>
                <Input
                  id="cohort-start"
                  type="date"
                  {...register("start_date")}
                />
                {errors.start_date ? (
                  <p className="text-xs text-destructive">
                    {errors.start_date.message}
                  </p>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="cohort-end">End Date</Label>
                <Input id="cohort-end" type="date" {...register("end_date")} />
                {errors.end_date ? (
                  <p className="text-xs text-destructive">
                    {errors.end_date.message}
                  </p>
                ) : null}
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <label className="flex cursor-pointer items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={isFeedbackOpenValue}
                  onChange={(e) =>
                    setValue("is_feedback_open", e.target.checked)
                  }
                  className="size-4 rounded border-input"
                />
                <span>Public trainee feedback is open</span>
              </label>

              <label className="flex cursor-pointer items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={isActiveValue}
                  onChange={(e) => setValue("is_active", e.target.checked)}
                  className="size-4 rounded border-input"
                />
                <span>Cohort is active</span>
              </label>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    Saving...
                  </>
                ) : editingCohort ? (
                  "Save Changes"
                ) : (
                  "Create Cohort"
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
