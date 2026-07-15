"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle, Loader2, Plus } from "lucide-react";
import { createTrainerFeedbackAction } from "@/app/(dashboard)/feedback/actions";
import {
  createTrainerFeedbackSchema,
  type CreateTrainerFeedbackInput,
} from "@/lib/validations/feedback";
import type { FeedbackEnrollmentOption, FeedbackModuleOption } from "./types";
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
import { Textarea } from "@/components/ui/textarea";

export function AddTrainerNoteDialog({
  enrollmentOptions,
  modulesByEnrollment,
  lockEnrollment = false,
  buttonLabel = "Add Trainer Note",
  onCreated,
}: {
  enrollmentOptions: FeedbackEnrollmentOption[];
  modulesByEnrollment: Record<string, FeedbackModuleOption[]>;
  lockEnrollment?: boolean;
  buttonLabel?: string;
  onCreated?: () => void;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const defaultEnrollmentId = enrollmentOptions[0]?.enrollment_id ?? "";

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    control,
    formState: { errors, isSubmitting },
  } = useForm<CreateTrainerFeedbackInput>({
    resolver: zodResolver(createTrainerFeedbackSchema),
    defaultValues: {
      enrollment_id: defaultEnrollmentId,
      module_id: "",
      period_label: "",
      strengths: "",
      areas_for_improvement: "",
      conduct_notes: "",
    },
  });

  const selectedEnrollmentId =
    useWatch({ control, name: "enrollment_id" }) || defaultEnrollmentId;
  const selectedModuleId = useWatch({ control, name: "module_id" }) ?? "";

  const enrollmentLabels = useMemo(
    () =>
      new Map(
        enrollmentOptions.map((e) => [
          e.enrollment_id,
          lockEnrollment
            ? `${e.course_title} · ${e.cohort_name}`
            : `${e.trainee_name} (${e.trainee_code})`,
        ])
      ),
    [enrollmentOptions, lockEnrollment]
  );

  const availableModules = useMemo(
    () => modulesByEnrollment[selectedEnrollmentId] ?? [],
    [modulesByEnrollment, selectedEnrollmentId]
  );

  const moduleLabels = useMemo(() => {
    const map = new Map<string, string>([
      ["", "General / No Specific Module"],
    ]);
    availableModules.forEach((m) =>
      map.set(m.id, `M${m.sort_order}: ${m.title}`)
    );
    return map;
  }, [availableModules]);

  function openDialog() {
    setServerError(null);
    reset({
      enrollment_id: enrollmentOptions[0]?.enrollment_id ?? "",
      module_id: "",
      period_label: "",
      strengths: "",
      areas_for_improvement: "",
      conduct_notes: "",
    });
    setOpen(true);
  }

  async function onSubmit(values: CreateTrainerFeedbackInput) {
    setServerError(null);
    const result = await createTrainerFeedbackAction(values);
    if (!result.ok) {
      setServerError(result.error);
      return;
    }

    setOpen(false);
    onCreated?.();
    router.refresh();
  }

  return (
    <>
      <Button
        type="button"
        onClick={openDialog}
        disabled={enrollmentOptions.length === 0}
        className="h-9 gap-1.5"
      >
        <Plus className="size-4" />
        <span>{buttonLabel}</span>
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Add Trainer-to-Trainee Note</DialogTitle>
            <DialogDescription>
              Record structured strengths, improvement areas, and conduct notes.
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
              <Label>
                {lockEnrollment ? "Cohort Enrollment" : "Trainee"}
              </Label>
              <Select
                value={selectedEnrollmentId}
                onValueChange={(value) => {
                  setValue("enrollment_id", value ?? "", {
                    shouldValidate: true,
                  });
                  setValue("module_id", "");
                }}
                disabled={lockEnrollment && enrollmentOptions.length <= 1}
              >
                <SelectTrigger className="h-10 w-full">
                  <SelectValue>
                    {(value: string | null) =>
                      value
                        ? enrollmentLabels.get(value) ?? "Select trainee"
                        : "Select trainee"
                    }
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {enrollmentOptions.map((opt) => (
                    <SelectItem
                      key={opt.enrollment_id}
                      value={opt.enrollment_id}
                    >
                      {lockEnrollment
                        ? `${opt.course_title} · ${opt.cohort_name}`
                        : `${opt.trainee_name} (${opt.trainee_code})`}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {errors.enrollment_id ? (
                <p className="text-xs text-destructive">
                  {errors.enrollment_id.message}
                </p>
              ) : null}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="note-period-label">Period Label</Label>
                <Input
                  id="note-period-label"
                  placeholder="Week 2 / Mid-Cohort"
                  className="h-10"
                  {...register("period_label")}
                />
                {errors.period_label ? (
                  <p className="text-xs text-destructive">
                    {errors.period_label.message}
                  </p>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <Label>Module (optional)</Label>
                <Select
                  value={selectedModuleId}
                  onValueChange={(value) =>
                    setValue("module_id", value ?? "", {
                      shouldValidate: true,
                    })
                  }
                >
                  <SelectTrigger className="h-10 w-full">
                    <SelectValue>
                      {(value: string | null) =>
                        moduleLabels.get(value ?? "") ??
                        "General / No Specific Module"
                      }
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">
                      General / No Specific Module
                    </SelectItem>
                    {availableModules.map((m) => (
                      <SelectItem key={m.id} value={m.id}>
                        M{m.sort_order}: {m.title}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="note-strengths">Strengths</Label>
              <Textarea
                id="note-strengths"
                rows={3}
                placeholder="Key practical or behavioral strengths observed..."
                {...register("strengths")}
              />
              {errors.strengths ? (
                <p className="text-xs text-destructive">
                  {errors.strengths.message}
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="note-improvement">Areas for Improvement</Label>
              <Textarea
                id="note-improvement"
                rows={3}
                placeholder="Skills or habits needing additional practice..."
                {...register("areas_for_improvement")}
              />
              {errors.areas_for_improvement ? (
                <p className="text-xs text-destructive">
                  {errors.areas_for_improvement.message}
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="note-conduct">Conduct Notes (optional)</Label>
              <Textarea
                id="note-conduct"
                rows={2}
                placeholder="Punctuality, teamwork, safety compliance..."
                {...register("conduct_notes")}
              />
              {errors.conduct_notes ? (
                <p className="text-xs text-destructive">
                  {errors.conduct_notes.message}
                </p>
              ) : null}
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    Saving...
                  </>
                ) : (
                  "Save Trainer Note"
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
