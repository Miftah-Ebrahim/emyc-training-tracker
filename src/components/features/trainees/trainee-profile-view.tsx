"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  AlertCircle,
  ArrowLeft,
  Award,
  Calendar,
  Camera,
  Check,
  Copy,
  Loader2,
  Mail,
  Pencil,
  Phone,
  Plus,
  Trash2,
  User,
} from "lucide-react";
import { deleteTrainerFeedbackAction } from "@/app/(dashboard)/feedback/actions";
import {
  enrollTraineeInCohortAction,
  updateEnrollmentStatusAction,
  updateTraineeAction,
} from "@/app/(dashboard)/trainees/actions";
import {
  ALLOWED_PHOTO_MIME_TYPES,
  MAX_PHOTO_SIZE_BYTES,
  enrollTraineeSchema,
  updateEnrollmentStatusSchema,
  updateTraineeSchema,
  type EnrollTraineeInput,
  type UpdateEnrollmentStatusInput,
  type UpdateTraineeInput,
} from "@/lib/validations/trainees";
import type { AttendanceStatus, EnrollmentStatus } from "@/types/database";
import { AddTrainerNoteDialog } from "@/components/features/feedback/add-trainer-note-dialog";
import type { FeedbackEnrollmentOption } from "@/components/features/feedback/types";
import { ProgressBar } from "@/components/features/progress/progress-bar";
import { TraineeAvatar } from "./trainee-avatar";
import type {
  CohortOption,
  EnrollmentSummaryItem,
  TraineeDetailData,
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";

const GENDER_LABELS = {
  male: "Male",
  female: "Female",
  other: "Other",
} as const;

const STATUS_LABELS: Record<EnrollmentStatus, string> = {
  active: "Active",
  completed: "Completed",
  dropped_out: "Dropped Out",
};

const ATTENDANCE_LABELS: Record<AttendanceStatus, string> = {
  present: "Present",
  absent: "Absent",
  late: "Late",
  excused: "Excused",
};

function attendanceBadgeVariant(
  status: AttendanceStatus
): "default" | "secondary" | "destructive" | "outline" {
  if (status === "present") return "default";
  if (status === "absent") return "destructive";
  if (status === "late") return "secondary";
  return "outline";
}

function statusBadgeVariant(
  status: EnrollmentStatus
): "default" | "secondary" | "destructive" | "outline" {
  if (status === "active") return "default";
  if (status === "completed") return "secondary";
  return "destructive";
}

export function TraineeProfileView({
  trainee,
  availableCohorts,
}: {
  trainee: TraineeDetailData;
  availableCohorts: CohortOption[];
}) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [signedPhotoUrl, setSignedPhotoUrl] = useState<string | null>(
    trainee.signedPhotoUrl
  );
  const [photoUploading, setPhotoUploading] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  const [editOpen, setEditOpen] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  const [enrollOpen, setEnrollOpen] = useState(false);
  const [enrollError, setEnrollError] = useState<string | null>(null);

  const [statusOpen, setStatusOpen] = useState(false);
  const [selectedEnrollment, setSelectedEnrollment] =
    useState<EnrollmentSummaryItem | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);

  const [noteDeleteError, setNoteDeleteError] = useState<string | null>(null);
  const [isDeletingNote, startDeleteNoteTransition] = useTransition();

  const feedbackEnrollmentOptions: FeedbackEnrollmentOption[] = useMemo(
    () =>
      trainee.enrollments.map((e) => ({
        enrollment_id: e.id,
        trainee_id: trainee.id,
        trainee_name: trainee.full_name,
        trainee_code: trainee.trainee_code,
        course_title: e.course_title,
        cohort_name: e.cohort_name,
        status: e.status,
      })),
    [trainee.enrollments, trainee.full_name, trainee.id, trainee.trainee_code]
  );

  const enrolledCohortIds = useMemo(
    () => new Set(trainee.enrollments.map((e) => e.cohort_id)),
    [trainee.enrollments]
  );

  const eligibleCohorts = useMemo(
    () => availableCohorts.filter((c) => !enrolledCohortIds.has(c.id)),
    [availableCohorts, enrolledCohortIds]
  );

  const cohortLabels = useMemo(
    () =>
      new Map(
        eligibleCohorts.map((c) => [c.id, `${c.name} — ${c.course_title}`])
      ),
    [eligibleCohorts]
  );

  const editForm = useForm<UpdateTraineeInput>({
    resolver: zodResolver(updateTraineeSchema),
    defaultValues: {
      id: trainee.id,
      full_name: trainee.full_name,
      gender: trainee.gender,
      age: trainee.age,
      phone: trainee.phone,
      email: trainee.email ?? "",
    },
  });

  const enrollForm = useForm<EnrollTraineeInput>({
    resolver: zodResolver(enrollTraineeSchema),
    defaultValues: {
      trainee_id: trainee.id,
      cohort_id: "",
    },
  });

  const statusForm = useForm<UpdateEnrollmentStatusInput>({
    resolver: zodResolver(updateEnrollmentStatusSchema),
    defaultValues: {
      enrollment_id: "",
      status: "active",
      dropout_reason: "",
    },
  });

  const editGender = useWatch({ control: editForm.control, name: "gender" });
  const enrollCohortId = useWatch({
    control: enrollForm.control,
    name: "cohort_id",
  });
  const currentStatusChoice = useWatch({
    control: statusForm.control,
    name: "status",
  });

  async function handleCopyCode() {
    try {
      await navigator.clipboard.writeText(trainee.trainee_code);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      // Clipboard unsupported
    }
  }

  async function handlePhotoSelected(
    event: React.ChangeEvent<HTMLInputElement>
  ) {
    setPhotoError(null);
    const file = event.target.files?.[0];
    if (!file) return;

    if (
      !ALLOWED_PHOTO_MIME_TYPES.includes(
        file.type as (typeof ALLOWED_PHOTO_MIME_TYPES)[number]
      )
    ) {
      setPhotoError("Unsupported file type. Use JPEG, PNG, or WebP.");
      event.target.value = "";
      return;
    }

    if (file.size > MAX_PHOTO_SIZE_BYTES) {
      setPhotoError("Photo must be 2MB or smaller.");
      event.target.value = "";
      return;
    }

    setPhotoUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);

      const response = await fetch(`/api/trainees/${trainee.id}/photo`, {
        method: "POST",
        body: formData,
      });

      const payload = (await response.json()) as {
        ok: boolean;
        signedUrl?: string | null;
        error?: string;
      };

      if (!response.ok || !payload.ok) {
        setPhotoError(payload.error ?? "Photo upload failed.");
        return;
      }

      if (payload.signedUrl) {
        setSignedPhotoUrl(payload.signedUrl);
      }
      router.refresh();
    } catch {
      setPhotoError("Network error while uploading photo.");
    } finally {
      setPhotoUploading(false);
      event.target.value = "";
    }
  }

  function openEditProfile() {
    setEditError(null);
    editForm.reset({
      id: trainee.id,
      full_name: trainee.full_name,
      gender: trainee.gender,
      age: trainee.age,
      phone: trainee.phone,
      email: trainee.email ?? "",
    });
    setEditOpen(true);
  }

  async function onEditSubmit(values: UpdateTraineeInput) {
    setEditError(null);
    const result = await updateTraineeAction(values);
    if (!result.ok) {
      setEditError(result.error);
      return;
    }
    setEditOpen(false);
    router.refresh();
  }

  function openEnrollDialog() {
    setEnrollError(null);
    enrollForm.reset({
      trainee_id: trainee.id,
      cohort_id: eligibleCohorts[0]?.id ?? "",
    });
    setEnrollOpen(true);
  }

  async function onEnrollSubmit(values: EnrollTraineeInput) {
    setEnrollError(null);
    const result = await enrollTraineeInCohortAction(values);
    if (!result.ok) {
      setEnrollError(result.error);
      return;
    }
    setEnrollOpen(false);
    router.refresh();
  }

  function openStatusDialog(enrollment: EnrollmentSummaryItem) {
    setSelectedEnrollment(enrollment);
    setStatusError(null);
    statusForm.reset({
      enrollment_id: enrollment.id,
      status: enrollment.status,
      dropout_reason: enrollment.dropout_reason ?? "",
    });
    setStatusOpen(true);
  }

  async function onStatusSubmit(values: UpdateEnrollmentStatusInput) {
    setStatusError(null);
    const result = await updateEnrollmentStatusAction(values);
    if (!result.ok) {
      setStatusError(result.error);
      return;
    }
    setStatusOpen(false);
    router.refresh();
  }

  function handleDeleteTrainerNote(noteId: string) {
    setNoteDeleteError(null);
    startDeleteNoteTransition(async () => {
      const result = await deleteTrainerFeedbackAction({ id: noteId });
      if (!result.ok) {
        setNoteDeleteError(result.error);
        return;
      }
      router.refresh();
    });
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <Link
          href="/trainees"
          className="inline-flex h-9 items-center gap-1.5 rounded-md border bg-background px-3 text-sm font-medium transition-colors hover:bg-muted"
        >
          <ArrowLeft className="size-4" />
          Back to Trainees
        </Link>
      </div>

      {/* Header Card */}
      <Card className="rounded-lg border shadow-none">
        <CardContent className="p-5 sm:p-6">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
              <div className="flex flex-col items-start gap-2">
                <TraineeAvatar
                  name={trainee.full_name}
                  signedUrl={signedPhotoUrl}
                  size="lg"
                />
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={handlePhotoSelected}
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={photoUploading}
                  onClick={() => fileInputRef.current?.click()}
                  className="gap-1.5"
                >
                  {photoUploading ? (
                    <>
                      <Loader2 className="size-3.5 animate-spin" />
                      Uploading...
                    </>
                  ) : (
                    <>
                      <Camera className="size-3.5" />
                      {signedPhotoUrl ? "Change Photo" : "Upload Photo"}
                    </>
                  )}
                </Button>
                {photoError ? (
                  <p className="max-w-48 text-xs text-destructive">
                    {photoError}
                  </p>
                ) : null}
              </div>

              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-2xl font-semibold tracking-tight">
                    {trainee.full_name}
                  </h1>
                  {trainee.branch ? (
                    <Badge variant="secondary">
                      {trainee.branch.name} ({trainee.branch.code})
                    </Badge>
                  ) : null}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopyCode}
                    className="inline-flex items-center gap-1.5 rounded-md border bg-muted/40 px-2.5 py-1 font-mono text-xs font-semibold transition-colors hover:bg-muted"
                    title="Copy Unique Trainee ID"
                  >
                    <span>{trainee.trainee_code}</span>
                    {copiedCode ? (
                      <Check className="size-3.5 text-foreground" />
                    ) : (
                      <Copy className="size-3.5 text-muted-foreground" />
                    )}
                  </button>
                  {copiedCode ? (
                    <span className="text-xs text-muted-foreground">
                      Copied ID
                    </span>
                  ) : null}
                </div>

                <div className="flex flex-wrap gap-x-5 gap-y-1.5 pt-1 text-sm text-muted-foreground">
                  <span className="inline-flex items-center gap-1.5">
                    <Phone className="size-3.5" />
                    <span className="font-mono text-xs text-foreground">
                      {trainee.phone}
                    </span>
                  </span>
                  {trainee.email ? (
                    <span className="inline-flex items-center gap-1.5">
                      <Mail className="size-3.5" />
                      <span>{trainee.email}</span>
                    </span>
                  ) : null}
                  <span className="inline-flex items-center gap-1.5">
                    <User className="size-3.5" />
                    <span>
                      {GENDER_LABELS[trainee.gender]} · {trainee.age} yrs
                    </span>
                  </span>
                </div>
              </div>
            </div>

            <Button
              type="button"
              variant="outline"
              onClick={openEditProfile}
              className="h-10 gap-2 self-start"
            >
              <Pencil className="size-4" />
              Edit Profile
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Enrollments Section */}
      <Card className="rounded-lg border shadow-none">
        <CardHeader className="flex flex-col gap-3 border-b pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-base font-semibold">
              Cohort Enrollments ({trainee.enrollments.length})
            </CardTitle>
            <CardDescription>
              Course enrollments and status lifecycle within{" "}
              {trainee.branch?.name ?? "this branch"}.
            </CardDescription>
          </div>
          <Button
            type="button"
            onClick={openEnrollDialog}
            disabled={eligibleCohorts.length === 0}
            className="h-9 gap-1.5"
          >
            <Plus className="size-4" />
            Enroll in Cohort
          </Button>
        </CardHeader>

        <CardContent className="p-4 sm:p-5">
          {trainee.enrollments.length === 0 ? (
            <p className="rounded-md border border-dashed py-8 text-center text-sm text-muted-foreground">
              This trainee is not enrolled in any cohort yet.
            </p>
          ) : (
            <div className="space-y-3">
              {trainee.enrollments.map((enrollment) => (
                <div
                  key={enrollment.id}
                  className="flex flex-col gap-3 rounded-md border p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-semibold">{enrollment.course_title}</p>
                      <Badge variant={statusBadgeVariant(enrollment.status)}>
                        {STATUS_LABELS[enrollment.status]}
                      </Badge>
                    </div>
                    <p className="text-sm text-muted-foreground">
                      {enrollment.cohort_name}
                    </p>
                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                      <span className="inline-flex items-center gap-1 font-mono">
                        <Calendar className="size-3.5" />
                        {enrollment.start_date} – {enrollment.end_date}
                      </span>
                      <span>Enrolled: {enrollment.enrolled_at}</span>
                      {enrollment.completed_at ? (
                        <span>Completed: {enrollment.completed_at}</span>
                      ) : null}
                    </div>
                    {enrollment.status === "dropped_out" &&
                    enrollment.dropout_reason ? (
                      <p className="text-xs text-destructive">
                        Dropout reason: {enrollment.dropout_reason}
                      </p>
                    ) : null}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 self-start sm:self-center">
                    {enrollment.status === "completed" ? (
                      <Link
                        href={`/certificates/${enrollment.id}`}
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
                      onClick={() => openStatusDialog(enrollment)}
                    >
                      Update Status
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Summary Tabs */}
      <Tabs defaultValue="attendance" className="space-y-3">
        <TabsList className="h-auto w-full flex-wrap justify-start gap-1 p-1 sm:w-fit">
          <TabsTrigger value="attendance" className="h-9 px-3">
            Attendance History ({trainee.attendanceHistory.length})
          </TabsTrigger>
          <TabsTrigger value="progress" className="h-9 px-3">
            Module Progress ({trainee.enrollmentProgress.length})
          </TabsTrigger>
          <TabsTrigger value="notes" className="h-9 px-3">
            Trainer Notes ({trainee.trainerNotes.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="attendance">
          <Card className="rounded-lg border shadow-none">
            <CardHeader className="flex flex-col gap-3 border-b pb-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle className="text-base font-semibold">
                  Attendance History
                </CardTitle>
                <CardDescription>
                  Recorded daily session attendance across enrolled cohorts.
                </CardDescription>
              </div>
              <Link
                href="/attendance"
                className="inline-flex h-9 items-center rounded-md border px-3 text-xs font-medium transition-colors hover:bg-muted"
              >
                Open Attendance
              </Link>
            </CardHeader>
            <CardContent className="space-y-4 p-4 sm:p-5">
              {(() => {
                const total = trainee.attendanceHistory.length;
                const present = trainee.attendanceHistory.filter(
                  (r) => r.status === "present"
                ).length;
                const absent = trainee.attendanceHistory.filter(
                  (r) => r.status === "absent"
                ).length;
                const late = trainee.attendanceHistory.filter(
                  (r) => r.status === "late"
                ).length;
                const excused = trainee.attendanceHistory.filter(
                  (r) => r.status === "excused"
                ).length;
                const rate =
                  total === 0
                    ? 0
                    : Math.round(((present + late) / total) * 1000) / 10;

                return (
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
                    <div className="rounded-md border p-3">
                      <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                        Attendance Rate
                      </p>
                      <p className="text-xl font-semibold tabular-nums">
                        {rate}%
                      </p>
                    </div>
                    <div className="rounded-md border p-3">
                      <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                        Present
                      </p>
                      <p className="text-xl font-semibold tabular-nums">
                        {present}
                      </p>
                    </div>
                    <div className="rounded-md border p-3">
                      <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                        Absent
                      </p>
                      <p className="text-xl font-semibold tabular-nums">
                        {absent}
                      </p>
                    </div>
                    <div className="rounded-md border p-3">
                      <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                        Late
                      </p>
                      <p className="text-xl font-semibold tabular-nums">
                        {late}
                      </p>
                    </div>
                    <div className="rounded-md border p-3">
                      <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                        Excused
                      </p>
                      <p className="text-xl font-semibold tabular-nums">
                        {excused}
                      </p>
                    </div>
                  </div>
                );
              })()}

              {trainee.attendanceHistory.length === 0 ? (
                <p className="rounded-md border border-dashed py-6 text-center text-sm text-muted-foreground">
                  No attendance sessions have been recorded for this trainee
                  yet.
                </p>
              ) : (
                <div className="rounded-md border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Date (GC)</TableHead>
                        <TableHead>Course / Cohort</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Notes</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {trainee.attendanceHistory.map((rec) => (
                        <TableRow key={rec.id}>
                          <TableCell className="font-mono text-xs font-semibold">
                            {rec.session_date}
                          </TableCell>
                          <TableCell className="text-sm">
                            {rec.course_title} ·{" "}
                            <span className="text-muted-foreground">
                              {rec.cohort_name}
                            </span>
                          </TableCell>
                          <TableCell>
                            <Badge variant={attendanceBadgeVariant(rec.status)}>
                              {ATTENDANCE_LABELS[rec.status]}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground">
                            {rec.notes || "—"}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="progress">
          <Card className="rounded-lg border shadow-none">
            <CardHeader className="border-b pb-4">
              <CardTitle className="text-base font-semibold">
                Module Progress &amp; Scores
              </CardTitle>
              <CardDescription>
                Per-module completion status and practical/theoretical scores
                across enrollments.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5 p-4 sm:p-5">
              {trainee.enrollmentProgress.length === 0 ? (
                <p className="rounded-md border border-dashed py-6 text-center text-sm text-muted-foreground">
                  Enroll this trainee in a cohort to track module progress.
                </p>
              ) : (
                trainee.enrollmentProgress.map((ep) => (
                  <div
                    key={ep.enrollment_id}
                    className="space-y-3 rounded-lg border p-4"
                  >
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                      <div className="space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-semibold">{ep.course_title}</p>
                          <Badge variant={statusBadgeVariant(ep.status)}>
                            {STATUS_LABELS[ep.status]}
                          </Badge>
                        </div>
                        <p className="text-xs text-muted-foreground">
                          {ep.cohort_name}
                        </p>
                      </div>

                      <Link
                        href={`/progress?cohort=${ep.cohort_id}`}
                        className="inline-flex h-8 items-center self-start rounded-md border px-2.5 text-xs font-medium transition-colors hover:bg-muted"
                      >
                        Update Progress
                      </Link>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                        <span>Progress: {ep.progress_percent}%</span>
                        <span className="text-muted-foreground">
                          {ep.completed_modules}/{ep.total_modules} modules
                        </span>
                      </div>
                      <ProgressBar percent={ep.progress_percent} />
                    </div>

                    {ep.modules.length === 0 ? (
                      <p className="text-xs text-muted-foreground">
                        No modules configured for this course yet.
                      </p>
                    ) : (
                      <div className="rounded-md border">
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead className="w-16">Order</TableHead>
                              <TableHead>Module</TableHead>
                              <TableHead>Status</TableHead>
                              <TableHead>Practical</TableHead>
                              <TableHead>Theoretical</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {ep.modules.map((mod) => (
                              <TableRow key={mod.module_id}>
                                <TableCell className="font-mono text-xs text-muted-foreground">
                                  M{mod.sort_order}
                                </TableCell>
                                <TableCell className="font-medium">
                                  {mod.title}
                                </TableCell>
                                <TableCell>
                                  <Badge
                                    variant={
                                      mod.is_completed ? "default" : "outline"
                                    }
                                  >
                                    {mod.is_completed ? "Completed" : "Pending"}
                                  </Badge>
                                </TableCell>
                                <TableCell className="font-mono text-xs tabular-nums">
                                  {mod.practical_score !== null
                                    ? `${mod.practical_score} / ${mod.max_practical_score}`
                                    : `— / ${mod.max_practical_score}`}
                                </TableCell>
                                <TableCell className="font-mono text-xs tabular-nums">
                                  {mod.theoretical_score !== null
                                    ? `${mod.theoretical_score} / ${mod.max_theoretical_score}`
                                    : `— / ${mod.max_theoretical_score}`}
                                </TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </div>
                    )}
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="notes">
          <Card className="rounded-lg border shadow-none">
            <CardHeader className="flex flex-col gap-3 border-b pb-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle className="text-base font-semibold">
                  Trainer Notes ({trainee.trainerNotes.length})
                </CardTitle>
                <CardDescription>
                  Structured trainer-to-trainee observations and coaching
                  notes.
                </CardDescription>
              </div>
              <AddTrainerNoteDialog
                enrollmentOptions={feedbackEnrollmentOptions}
                modulesByEnrollment={trainee.modulesByEnrollment}
                lockEnrollment
                buttonLabel="Add Trainer Note"
              />
            </CardHeader>

            <CardContent className="space-y-4 p-4 sm:p-5">
              {noteDeleteError ? (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
                >
                  <AlertCircle className="mt-0.5 size-4 shrink-0" />
                  <span>{noteDeleteError}</span>
                </div>
              ) : null}

              {trainee.trainerNotes.length === 0 ? (
                <p className="rounded-md border border-dashed py-6 text-center text-sm text-muted-foreground">
                  {feedbackEnrollmentOptions.length === 0
                    ? "Enroll this trainee in a cohort before logging trainer notes."
                    : "No trainer notes logged for this trainee yet."}
                </p>
              ) : (
                <div className="space-y-3">
                  {trainee.trainerNotes.map((note) => (
                    <div
                      key={note.id}
                      className="space-y-3 rounded-lg border p-4"
                    >
                      <div className="flex flex-col gap-2 border-b pb-3 sm:flex-row sm:items-center sm:justify-between">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <Badge variant="secondary">
                              {note.period_label}
                            </Badge>
                            {note.module_label ? (
                              <Badge variant="outline">
                                {note.module_label}
                              </Badge>
                            ) : null}
                            <span className="text-xs text-muted-foreground">
                              {note.course_title} · {note.cohort_name}
                            </span>
                          </div>
                          <p className="text-xs text-muted-foreground">
                            By {note.trainer_name || "Staff"} ·{" "}
                            <span className="font-mono">
                              {note.created_at.slice(0, 10)}
                            </span>
                          </p>
                        </div>

                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={isDeletingNote}
                          onClick={() => handleDeleteTrainerNote(note.id)}
                          className="gap-1.5 self-start text-destructive hover:text-destructive sm:self-center"
                        >
                          <Trash2 className="size-3.5" />
                          Delete
                        </Button>
                      </div>

                      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                        <div className="space-y-1">
                          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                            Strengths
                          </p>
                          <p className="whitespace-pre-line text-sm">
                            {note.strengths}
                          </p>
                        </div>

                        <div className="space-y-1">
                          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                            Areas for Improvement
                          </p>
                          <p className="whitespace-pre-line text-sm">
                            {note.areas_for_improvement}
                          </p>
                        </div>

                        {note.conduct_notes ? (
                          <div className="space-y-1 border-t pt-3 md:col-span-2">
                            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                              Conduct Notes
                            </p>
                            <p className="whitespace-pre-line text-sm text-muted-foreground">
                              {note.conduct_notes}
                            </p>
                          </div>
                        ) : null}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Edit Profile Dialog */}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Edit Trainee Profile</DialogTitle>
            <DialogDescription>
              Update contact or demographic details for {trainee.trainee_code}.
            </DialogDescription>
          </DialogHeader>

          <form
            onSubmit={editForm.handleSubmit(onEditSubmit)}
            className="space-y-4"
          >
            {editError ? (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
              >
                <AlertCircle className="mt-0.5 size-4 shrink-0" />
                <span>{editError}</span>
              </div>
            ) : null}

            <div className="space-y-1.5">
              <Label htmlFor="edit-full-name">Full Name</Label>
              <Input
                id="edit-full-name"
                {...editForm.register("full_name")}
              />
              {editForm.formState.errors.full_name ? (
                <p className="text-xs text-destructive">
                  {editForm.formState.errors.full_name.message}
                </p>
              ) : null}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Gender</Label>
                <Select
                  value={editGender}
                  onValueChange={(value) => {
                    if (
                      value === "male" ||
                      value === "female" ||
                      value === "other"
                    ) {
                      editForm.setValue("gender", value, {
                        shouldValidate: true,
                      });
                    }
                  }}
                >
                  <SelectTrigger className="w-full">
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
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="edit-age">Age (10–100)</Label>
                <Input
                  id="edit-age"
                  type="number"
                  min={10}
                  max={100}
                  {...editForm.register("age", { valueAsNumber: true })}
                />
                {editForm.formState.errors.age ? (
                  <p className="text-xs text-destructive">
                    {editForm.formState.errors.age.message}
                  </p>
                ) : null}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="edit-phone">Phone</Label>
              <Input id="edit-phone" {...editForm.register("phone")} />
              {editForm.formState.errors.phone ? (
                <p className="text-xs text-destructive">
                  {editForm.formState.errors.phone.message}
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="edit-email">Email (optional)</Label>
              <Input
                id="edit-email"
                type="email"
                {...editForm.register("email")}
              />
              {editForm.formState.errors.email ? (
                <p className="text-xs text-destructive">
                  {editForm.formState.errors.email.message}
                </p>
              ) : null}
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={editForm.formState.isSubmitting}>
                {editForm.formState.isSubmitting ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    Saving...
                  </>
                ) : (
                  "Save Changes"
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Enroll in Cohort Dialog */}
      <Dialog open={enrollOpen} onOpenChange={setEnrollOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Enroll in Cohort</DialogTitle>
            <DialogDescription>
              Select an active cohort in {trainee.branch?.name ?? "this branch"}.
            </DialogDescription>
          </DialogHeader>

          <form
            onSubmit={enrollForm.handleSubmit(onEnrollSubmit)}
            className="space-y-4"
          >
            {enrollError ? (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
              >
                <AlertCircle className="mt-0.5 size-4 shrink-0" />
                <span>{enrollError}</span>
              </div>
            ) : null}

            <div className="space-y-1.5">
              <Label>Cohort</Label>
              <Select
                value={enrollCohortId}
                onValueChange={(value) =>
                  enrollForm.setValue("cohort_id", value ?? "", {
                    shouldValidate: true,
                  })
                }
              >
                <SelectTrigger className="w-full">
                  <SelectValue>
                    {(value: string | null) =>
                      value
                        ? cohortLabels.get(value) ?? "Select cohort"
                        : "Select cohort"
                    }
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {eligibleCohorts.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name} — {c.course_title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {enrollForm.formState.errors.cohort_id ? (
                <p className="text-xs text-destructive">
                  {enrollForm.formState.errors.cohort_id.message}
                </p>
              ) : null}
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setEnrollOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={enrollForm.formState.isSubmitting}
              >
                {enrollForm.formState.isSubmitting ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    Enrolling...
                  </>
                ) : (
                  "Confirm Enrollment"
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Update Enrollment Status Dialog */}
      <Dialog open={statusOpen} onOpenChange={setStatusOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Update Enrollment Status</DialogTitle>
            <DialogDescription>
              {selectedEnrollment
                ? `${selectedEnrollment.course_title} — ${selectedEnrollment.cohort_name}`
                : ""}
            </DialogDescription>
          </DialogHeader>

          <form
            onSubmit={statusForm.handleSubmit(onStatusSubmit)}
            className="space-y-4"
          >
            {statusError ? (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
              >
                <AlertCircle className="mt-0.5 size-4 shrink-0" />
                <span>{statusError}</span>
              </div>
            ) : null}

            <div className="space-y-1.5">
              <Label>Status</Label>
              <Select
                value={currentStatusChoice}
                onValueChange={(value) => {
                  if (
                    value === "active" ||
                    value === "completed" ||
                    value === "dropped_out"
                  ) {
                    statusForm.setValue("status", value, {
                      shouldValidate: true,
                    });
                  }
                }}
              >
                <SelectTrigger className="w-full">
                  <SelectValue>
                    {(value: EnrollmentStatus | null) =>
                      value ? STATUS_LABELS[value] : "Select status"
                    }
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="completed">Completed</SelectItem>
                  <SelectItem value="dropped_out">Dropped Out</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {currentStatusChoice === "dropped_out" ? (
              <div className="space-y-1.5">
                <Label htmlFor="dropout-reason">Dropout Reason</Label>
                <Textarea
                  id="dropout-reason"
                  rows={3}
                  placeholder="Provide the reason for dropping out..."
                  {...statusForm.register("dropout_reason")}
                />
                {statusForm.formState.errors.dropout_reason ? (
                  <p className="text-xs text-destructive">
                    {statusForm.formState.errors.dropout_reason.message}
                  </p>
                ) : null}
              </div>
            ) : null}

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setStatusOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={statusForm.formState.isSubmitting}
              >
                {statusForm.formState.isSubmitting ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    Updating...
                  </>
                ) : (
                  "Update Status"
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
