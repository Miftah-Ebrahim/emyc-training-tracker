"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Check,
  Copy,
  Loader2,
  MessageSquare,
  QrCode,
  Star,
  Trash2,
  UserCheck,
} from "lucide-react";
import { cn } from "cn";
import { toggleCohortFeedbackAction } from "@/app/(dashboard)/admin/actions";
import {
  deleteTraineeFeedbackAction,
  deleteTrainerFeedbackAction,
} from "@/app/(dashboard)/feedback/actions";
import type { UserRole } from "@/types/database";
import { AddTrainerNoteDialog } from "./add-trainer-note-dialog";
import { QrCodeDialog } from "./qr-code-dialog";
import type {
  FeedbackBranchOption,
  FeedbackCohortOption,
  FeedbackEnrollmentOption,
  FeedbackModuleOption,
  TraineeFeedbackItem,
  TrainerFeedbackItem,
} from "./types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
} from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

function averageRating(values: number[]): string {
  if (values.length === 0) return "—";
  const avg = values.reduce((acc, v) => acc + v, 0) / values.length;
  return `${(Math.round(avg * 10) / 10).toFixed(1)} / 5`;
}

export function FeedbackWorkspace({
  userRole,
  branches,
  cohorts,
  selectedBranchId,
  selectedCohortId,
  enrollments,
  trainerNotes,
  traineeSubmissions,
}: {
  userRole: UserRole;
  branches: FeedbackBranchOption[];
  cohorts: FeedbackCohortOption[];
  selectedBranchId: string;
  selectedCohortId: string;
  enrollments: FeedbackEnrollmentOption[];
  trainerNotes: TrainerFeedbackItem[];
  traineeSubmissions: TraineeFeedbackItem[];
}) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<"trainer" | "trainee">("trainer");
  const [qrOpen, setQrOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [isNavigating, startNavTransition] = useTransition();
  const [isMutating, startMutation] = useTransition();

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

  const modulesByEnrollment = useMemo(() => {
    const map: Record<string, FeedbackModuleOption[]> = {};
    const cohortModules = selectedCohort?.modules ?? [];
    for (const e of enrollments) {
      map[e.enrollment_id] = cohortModules;
    }
    return map;
  }, [enrollments, selectedCohort?.modules]);

  const ratingsSummary = useMemo(() => {
    return {
      total: traineeSubmissions.length,
      trainerAvg: averageRating(
        traineeSubmissions.map((s) => s.trainer_rating)
      ),
      venueAvg: averageRating(traineeSubmissions.map((s) => s.venue_rating)),
      overallAvg: averageRating(
        traineeSubmissions.map((s) => s.overall_rating)
      ),
    };
  }, [traineeSubmissions]);

  function navigateTo(params: { branch?: string; cohort?: string }) {
    setActionError(null);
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
      router.push(`/feedback?${query.toString()}`);
    });
  }

  function handleBranchChange(branchId: string) {
    const cohortsInBranch =
      branchId === "all"
        ? cohorts
        : cohorts.filter((c) => c.branch_id === branchId);
    navigateTo({ branch: branchId, cohort: cohortsInBranch[0]?.id ?? "" });
  }

  async function handleCopyFeedbackLink() {
    if (!selectedCohort) return;
    const url = `${window.location.origin}/feedback/${selectedCohort.feedback_token}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      setActionError("Could not copy feedback link to clipboard.");
    }
  }

  function handleToggleFeedbackOpen() {
    if (!selectedCohort || userRole !== "super_admin") return;
    setActionError(null);
    startMutation(async () => {
      const result = await toggleCohortFeedbackAction({
        id: selectedCohort.id,
        value: !selectedCohort.is_feedback_open,
      });
      if (!result.ok) {
        setActionError(result.error);
        return;
      }
      router.refresh();
    });
  }

  function handleDeleteTrainerNote(id: string) {
    setActionError(null);
    startMutation(async () => {
      const result = await deleteTrainerFeedbackAction({ id });
      if (!result.ok) {
        setActionError(result.error);
        return;
      }
      router.refresh();
    });
  }

  function handleDeleteTraineeSubmission(id: string) {
    setActionError(null);
    startMutation(async () => {
      const result = await deleteTraineeFeedbackAction({ id });
      if (!result.ok) {
        setActionError(result.error);
        return;
      }
      router.refresh();
    });
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-col gap-2 border-b pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Two-Way Feedback
          </h1>
          <p className="text-sm text-muted-foreground">
            Log trainer-to-trainee observations and review cohort trainee
            feedback via QR links.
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
          userRole === "super_admin" ? "sm:grid-cols-2" : "sm:grid-cols-1"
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
                    : "No cohorts found"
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
      </div>

      {actionError ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2.5 text-sm text-destructive"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0" />
          <span>{actionError}</span>
        </div>
      ) : null}

      {!selectedCohort ? (
        <Card className="rounded-lg border shadow-none">
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            No cohorts available in your scope yet.
          </CardContent>
        </Card>
      ) : (
        <Tabs
          value={activeTab}
          onValueChange={(val) =>
            setActiveTab(val === "trainee" ? "trainee" : "trainer")
          }
          className="space-y-4"
        >
          <TabsList className="h-auto w-full flex-wrap justify-start gap-1 p-1 sm:w-fit">
            <TabsTrigger value="trainer" className="h-9 gap-1.5 px-3">
              <UserCheck className="size-4" />
              Trainer-to-Trainee Notes ({trainerNotes.length})
            </TabsTrigger>
            <TabsTrigger value="trainee" className="h-9 gap-1.5 px-3">
              <MessageSquare className="size-4" />
              Trainee Feedback &amp; QR Links ({traineeSubmissions.length})
            </TabsTrigger>
          </TabsList>

          {/* Tab 1: Trainer-to-Trainee Notes */}
          <TabsContent value="trainer" className="space-y-4">
            <div className="flex flex-col gap-3 rounded-lg border bg-background p-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-base font-semibold">
                  Trainer Observations — {selectedCohort.name}
                </h2>
                <p className="text-xs text-muted-foreground">
                  {selectedCohort.course_title} · {selectedCohort.branch_name}
                </p>
              </div>
              <AddTrainerNoteDialog
                enrollmentOptions={enrollments}
                modulesByEnrollment={modulesByEnrollment}
                buttonLabel="Add Trainer Note"
              />
            </div>

            {trainerNotes.length === 0 ? (
              <Card className="rounded-lg border shadow-none">
                <CardContent className="py-10 text-center text-sm text-muted-foreground">
                  No trainer notes logged for this cohort yet.
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-3">
                {trainerNotes.map((note) => (
                  <Card
                    key={note.id}
                    className="rounded-lg border shadow-none"
                  >
                    <CardHeader className="flex flex-col gap-2 border-b pb-3 sm:flex-row sm:items-center sm:justify-between">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Link
                            href={`/trainees/${note.trainee_id}`}
                            className="font-semibold hover:underline"
                          >
                            {note.trainee_name}
                          </Link>
                          <Badge
                            variant="outline"
                            className="font-mono text-xs"
                          >
                            {note.trainee_code}
                          </Badge>
                          <Badge variant="secondary">{note.period_label}</Badge>
                          {note.module_label ? (
                            <Badge variant="outline">
                              {note.module_label}
                            </Badge>
                          ) : null}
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
                        disabled={isMutating}
                        onClick={() => handleDeleteTrainerNote(note.id)}
                        className="gap-1.5 self-start text-destructive hover:text-destructive sm:self-center"
                      >
                        <Trash2 className="size-3.5" />
                        Delete
                      </Button>
                    </CardHeader>

                    <CardContent className="grid grid-cols-1 gap-4 p-4 md:grid-cols-2">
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
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>

          {/* Tab 2: Trainee Feedback & QR Links */}
          <TabsContent value="trainee" className="space-y-4">
            {/* Cohort Share & QR Strip */}
            <Card className="rounded-lg border shadow-none">
              <CardContent className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-semibold">{selectedCohort.name}</p>
                    <Badge
                      variant={
                        selectedCohort.is_feedback_open
                          ? "default"
                          : "secondary"
                      }
                    >
                      {selectedCohort.is_feedback_open
                        ? "Feedback Open"
                        : "Feedback Closed"}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {selectedCohort.course_title} ·{" "}
                    {selectedCohort.branch_name} ({selectedCohort.branch_code})
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleCopyFeedbackLink}
                    className="h-9 gap-1.5"
                  >
                    {copiedLink ? (
                      <>
                        <Check className="size-3.5" />
                        Copied Link
                      </>
                    ) : (
                      <>
                        <Copy className="size-3.5" />
                        Copy Link
                      </>
                    )}
                  </Button>

                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setQrOpen(true)}
                    className="h-9 gap-1.5"
                  >
                    <QrCode className="size-3.5" />
                    Show QR Code
                  </Button>

                  {userRole === "super_admin" ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={isMutating}
                      onClick={handleToggleFeedbackOpen}
                      className="h-9"
                    >
                      {selectedCohort.is_feedback_open
                        ? "Close Submissions"
                        : "Reopen Submissions"}
                    </Button>
                  ) : null}
                </div>
              </CardContent>
            </Card>

            {/* Ratings Summary Cards */}
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <Card className="rounded-lg border shadow-none">
                <CardHeader className="pb-1">
                  <CardDescription className="text-xs font-medium uppercase tracking-wider">
                    Total Responses
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <p className="text-2xl font-semibold tabular-nums">
                    {ratingsSummary.total}
                  </p>
                </CardContent>
              </Card>

              <Card className="rounded-lg border shadow-none">
                <CardHeader className="pb-1">
                  <CardDescription className="text-xs font-medium uppercase tracking-wider">
                    Avg Trainer Rating
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <p className="flex items-center gap-1.5 text-2xl font-semibold tabular-nums">
                    <Star className="size-4 text-muted-foreground" />
                    <span>{ratingsSummary.trainerAvg}</span>
                  </p>
                </CardContent>
              </Card>

              <Card className="rounded-lg border shadow-none">
                <CardHeader className="pb-1">
                  <CardDescription className="text-xs font-medium uppercase tracking-wider">
                    Avg Venue Rating
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <p className="flex items-center gap-1.5 text-2xl font-semibold tabular-nums">
                    <Star className="size-4 text-muted-foreground" />
                    <span>{ratingsSummary.venueAvg}</span>
                  </p>
                </CardContent>
              </Card>

              <Card className="rounded-lg border shadow-none">
                <CardHeader className="pb-1">
                  <CardDescription className="text-xs font-medium uppercase tracking-wider">
                    Avg Overall Rating
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <p className="flex items-center gap-1.5 text-2xl font-semibold tabular-nums">
                    <Star className="size-4 text-muted-foreground" />
                    <span>{ratingsSummary.overallAvg}</span>
                  </p>
                </CardContent>
              </Card>
            </div>

            {/* Submissions Feed */}
            {traineeSubmissions.length === 0 ? (
              <Card className="rounded-lg border shadow-none">
                <CardContent className="py-10 text-center text-sm text-muted-foreground">
                  No trainee feedback submissions received for this cohort yet.
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-3">
                {traineeSubmissions.map((sub) => (
                  <Card
                    key={sub.id}
                    className="rounded-lg border shadow-none"
                  >
                    <CardHeader className="flex flex-col gap-2 border-b pb-3 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex flex-wrap items-center gap-2">
                        {sub.is_anonymous || !sub.trainee_code_optional ? (
                          <Badge variant="secondary">Anonymous</Badge>
                        ) : (
                          <Badge variant="outline" className="font-mono text-xs">
                            {sub.trainee_code_optional}
                          </Badge>
                        )}
                        <span className="font-mono text-xs text-muted-foreground">
                          {sub.submitted_at.slice(0, 10)}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="outline" className="font-mono text-xs">
                          Trainer: {sub.trainer_rating}/5
                        </Badge>
                        <Badge variant="outline" className="font-mono text-xs">
                          Venue: {sub.venue_rating}/5
                        </Badge>
                        <Badge variant="default" className="font-mono text-xs">
                          Overall: {sub.overall_rating}/5
                        </Badge>

                        {userRole === "super_admin" ? (
                          <Button
                            type="button"
                            variant="outline"
                            size="icon-sm"
                            aria-label="Delete submission"
                            disabled={isMutating}
                            onClick={() => handleDeleteTraineeSubmission(sub.id)}
                            className="text-destructive hover:text-destructive"
                          >
                            <Trash2 className="size-3.5" />
                          </Button>
                        ) : null}
                      </div>
                    </CardHeader>

                    {sub.comments || sub.challenges ? (
                      <CardContent className="grid grid-cols-1 gap-4 p-4 md:grid-cols-2">
                        {sub.comments ? (
                          <div className="space-y-1">
                            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                              Comments / Suggestions
                            </p>
                            <p className="whitespace-pre-line text-sm">
                              {sub.comments}
                            </p>
                          </div>
                        ) : null}

                        {sub.challenges ? (
                          <div className="space-y-1">
                            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                              Challenges Faced
                            </p>
                            <p className="whitespace-pre-line text-sm">
                              {sub.challenges}
                            </p>
                          </div>
                        ) : null}
                      </CardContent>
                    ) : (
                      <CardContent className="py-3 text-xs text-muted-foreground">
                        No written comments provided.
                      </CardContent>
                    )}
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>
        </Tabs>
      )}

      {selectedCohort ? (
        <QrCodeDialog
          open={qrOpen}
          onOpenChange={setQrOpen}
          cohortName={selectedCohort.name}
          courseTitle={selectedCohort.course_title}
          branchName={selectedCohort.branch_name}
          feedbackToken={selectedCohort.feedback_token}
        />
      ) : null}
    </div>
  );
}
