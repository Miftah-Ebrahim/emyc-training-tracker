"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle, ImagePlus, Loader2, Plus, X } from "lucide-react";
import { createTraineeAction } from "@/app/(dashboard)/trainees/actions";
import {
  ALLOWED_PHOTO_MIME_TYPES,
  MAX_PHOTO_SIZE_BYTES,
  createTraineeSchema,
  type CreateTraineeInput,
} from "@/lib/validations/trainees";
import type { Tables, UserRole } from "@/types/database";
import type { BranchOption, CohortOption } from "./types";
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

const GENDER_LABELS = {
  male: "Male",
  female: "Female",
  other: "Other",
} as const;

export function RegisterTraineeDialog({
  userRole,
  userBranch,
  branches,
  cohorts,
  onCreated,
}: {
  userRole: UserRole;
  userBranch: BranchOption | null;
  branches: BranchOption[];
  cohorts: CohortOption[];
  onCreated: (trainee: Tables<"trainees">, photoWarning?: string) => void;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);

  const defaultBranchId =
    userRole === "trainer"
      ? (userBranch?.id ?? "")
      : (branches[0]?.id ?? "");

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    control,
    formState: { errors, isSubmitting },
  } = useForm<CreateTraineeInput>({
    resolver: zodResolver(createTraineeSchema),
    defaultValues: {
      full_name: "",
      gender: "female",
      age: 20,
      phone: "",
      email: "",
      branch_id: defaultBranchId,
      initial_cohort_id: "",
    },
  });

  const selectedGender = useWatch({ control, name: "gender" });
  const selectedBranchId =
    useWatch({ control, name: "branch_id" }) || defaultBranchId;
  const selectedCohortId =
    useWatch({ control, name: "initial_cohort_id" }) ?? "";

  const branchLabels = useMemo(
    () => new Map(branches.map((b) => [b.id, `${b.name} (${b.code})`])),
    [branches]
  );

  const branchCohorts = useMemo(() => {
    const activeBranch =
      userRole === "trainer" ? (userBranch?.id ?? "") : selectedBranchId;
    return cohorts.filter((c) => c.branch_id === activeBranch);
  }, [cohorts, selectedBranchId, userBranch?.id, userRole]);

  const cohortLabels = useMemo(
    () =>
      new Map(
        branchCohorts.map((c) => [c.id, `${c.name} — ${c.course_title}`])
      ),
    [branchCohorts]
  );

  useEffect(() => {
    return () => {
      if (photoPreviewUrl) {
        URL.revokeObjectURL(photoPreviewUrl);
      }
    };
  }, [photoPreviewUrl]);

  function clearPhoto() {
    if (photoPreviewUrl) {
      URL.revokeObjectURL(photoPreviewUrl);
    }
    setPhotoFile(null);
    setPhotoPreviewUrl(null);
    setPhotoError(null);
  }

  function openDialog() {
    setServerError(null);
    clearPhoto();
    reset({
      full_name: "",
      gender: "female",
      age: 20,
      phone: "",
      email: "",
      branch_id: defaultBranchId,
      initial_cohort_id: "",
    });
    setOpen(true);
  }

  function handlePhotoChange(event: React.ChangeEvent<HTMLInputElement>) {
    setPhotoError(null);
    const file = event.target.files?.[0];
    if (!file) {
      clearPhoto();
      return;
    }

    if (
      !ALLOWED_PHOTO_MIME_TYPES.includes(
        file.type as (typeof ALLOWED_PHOTO_MIME_TYPES)[number]
      )
    ) {
      setPhotoError("Use a JPEG, PNG, or WebP image.");
      event.target.value = "";
      return;
    }

    if (file.size > MAX_PHOTO_SIZE_BYTES) {
      setPhotoError("Photo must be 2MB or smaller.");
      event.target.value = "";
      return;
    }

    if (photoPreviewUrl) {
      URL.revokeObjectURL(photoPreviewUrl);
    }
    setPhotoFile(file);
    setPhotoPreviewUrl(URL.createObjectURL(file));
  }

  async function onSubmit(values: CreateTraineeInput) {
    setServerError(null);

    if (userRole === "super_admin" && !values.branch_id) {
      setServerError("Please select a branch.");
      return;
    }

    const result = await createTraineeAction(values);
    if (!result.ok || !result.data) {
      setServerError(
        !result.ok ? result.error : "Failed to register trainee."
      );
      return;
    }

    let photoWarning: string | undefined;
    if (photoFile) {
      const formData = new FormData();
      formData.append("file", photoFile);

      try {
        const res = await fetch(`/api/trainees/${result.data.id}/photo`, {
          method: "POST",
          body: formData,
        });
        const payload = (await res.json()) as { ok: boolean; error?: string };
        if (!res.ok || !payload.ok) {
          photoWarning =
            payload.error ?? "Photo upload failed after trainee registration.";
        }
      } catch {
        photoWarning = "Photo upload failed after trainee registration.";
      }
    }

    clearPhoto();
    setOpen(false);
    onCreated(result.data, photoWarning);
    router.refresh();
  }

  return (
    <>
      <Button
        type="button"
        onClick={openDialog}
        className="h-10 gap-2"
        disabled={
          (userRole === "trainer" && !userBranch) ||
          (userRole === "super_admin" && branches.length === 0)
        }
      >
        <Plus className="size-4" />
        Register Trainee
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Register New Trainee</DialogTitle>
            <DialogDescription>
              Unique Trainee ID (EMYC-BRANCH-YY-NNNN) is generated automatically
              upon save.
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
              <Label htmlFor="trainee-full-name">Full Name</Label>
              <Input
                id="trainee-full-name"
                placeholder="Selamawit Tadesse"
                className="h-10"
                {...register("full_name")}
              />
              {errors.full_name ? (
                <p className="text-xs text-destructive">
                  {errors.full_name.message}
                </p>
              ) : null}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Gender</Label>
                <Select
                  value={selectedGender}
                  onValueChange={(value) => {
                    if (
                      value === "male" ||
                      value === "female" ||
                      value === "other"
                    ) {
                      setValue("gender", value, { shouldValidate: true });
                    }
                  }}
                >
                  <SelectTrigger className="h-10 w-full">
                    <SelectValue>
                      {(value: "male" | "female" | "other" | null) =>
                        value ? GENDER_LABELS[value] : "Select gender"
                      }
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="female">Female</SelectItem>
                    <SelectItem value="male">Male</SelectItem>
                    <SelectItem value="other">Other</SelectItem>
                  </SelectContent>
                </Select>
                {errors.gender ? (
                  <p className="text-xs text-destructive">
                    {errors.gender.message}
                  </p>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="trainee-age">Age (10–100)</Label>
                <Input
                  id="trainee-age"
                  type="number"
                  min={10}
                  max={100}
                  className="h-10"
                  {...register("age", { valueAsNumber: true })}
                />
                {errors.age ? (
                  <p className="text-xs text-destructive">
                    {errors.age.message}
                  </p>
                ) : null}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="trainee-phone">Phone</Label>
                <Input
                  id="trainee-phone"
                  type="tel"
                  placeholder="+251 911 000000"
                  className="h-10"
                  {...register("phone")}
                />
                {errors.phone ? (
                  <p className="text-xs text-destructive">
                    {errors.phone.message}
                  </p>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="trainee-email">Email (optional)</Label>
                <Input
                  id="trainee-email"
                  type="email"
                  placeholder="trainee@example.com"
                  className="h-10"
                  {...register("email")}
                />
                {errors.email ? (
                  <p className="text-xs text-destructive">
                    {errors.email.message}
                  </p>
                ) : null}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Branch</Label>
              {userRole === "trainer" ? (
                <div className="flex h-10 items-center rounded-md border bg-muted/40 px-3">
                  <Badge variant="secondary">
                    {userBranch
                      ? `${userBranch.name} (${userBranch.code})`
                      : "No Branch Assigned"}
                  </Badge>
                </div>
              ) : (
                <Select
                  value={selectedBranchId}
                  onValueChange={(value) => {
                    setValue("branch_id", value ?? "", {
                      shouldValidate: true,
                    });
                    setValue("initial_cohort_id", "");
                  }}
                >
                  <SelectTrigger className="h-10 w-full">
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
              )}
              {errors.branch_id ? (
                <p className="text-xs text-destructive">
                  {errors.branch_id.message}
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <Label>Enroll in Cohort (optional)</Label>
              <Select
                value={selectedCohortId}
                onValueChange={(value) =>
                  setValue("initial_cohort_id", value ?? "", {
                    shouldValidate: true,
                  })
                }
              >
                <SelectTrigger className="h-10 w-full">
                  <SelectValue>
                    {(value: string | null) =>
                      value
                        ? cohortLabels.get(value) ?? "No initial enrollment"
                        : "No initial enrollment"
                    }
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">No initial enrollment</SelectItem>
                  {branchCohorts.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name} — {c.course_title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {branchCohorts.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  No active cohorts found for this branch.
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="trainee-photo">
                Trainee Photo (optional, JPEG/PNG/WebP, max 2MB)
              </Label>
              <div className="flex items-center gap-3">
                {photoPreviewUrl ? (
                  <div className="relative size-14 overflow-hidden rounded-md border">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={photoPreviewUrl}
                      alt="Preview"
                      className="h-full w-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={clearPhoto}
                      aria-label="Remove selected photo"
                      className="absolute top-0.5 right-0.5 rounded bg-background/90 p-0.5 text-foreground hover:bg-background"
                    >
                      <X className="size-3" />
                    </button>
                  </div>
                ) : (
                  <div className="flex size-14 items-center justify-center rounded-md border border-dashed bg-muted/30 text-muted-foreground">
                    <ImagePlus className="size-5" />
                  </div>
                )}
                <Input
                  id="trainee-photo"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handlePhotoChange}
                  className="h-10 cursor-pointer"
                />
              </div>
              {photoError ? (
                <p className="text-xs text-destructive">{photoError}</p>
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
                    Registering...
                  </>
                ) : (
                  "Register Trainee"
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
