"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Loader2,
  MessageSquarePlus,
  Pencil,
  RotateCcw,
  Save,
  Table2,
} from "lucide-react";
import { cn } from "cn";
import { saveBulkAttendanceAction } from "@/app/(dashboard)/attendance/actions";
import type { AttendanceStatus, UserRole } from "@/types/database";
import type {
  AttendanceBranchOption,
  AttendanceCohortOption,
  AttendanceHistoryMatrix,
  AttendanceRosterItem,
  RecentSessionSummary,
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

const STATUS_BUTTONS: {
  value: AttendanceStatus;
  label: string;
  activeClass: string;
}[] = [
  {
    value: "present",
    label: "Present",
    activeClass: "border-emerald-700 bg-emerald-700 text-white",
  },
  {
    value: "absent",
    label: "Absent",
    activeClass: "border-destructive bg-destructive text-white",
  },
  {
    value: "late",
    label: "Late",
    activeClass: "border-amber-600 bg-amber-600 text-white",
  },
  {
    value: "excused",
    label: "Excused",
    activeClass: "border-slate-700 bg-slate-700 text-white",
  },
];

const MATRIX_BADGE_MAP: Record<
  AttendanceStatus,
  { short: string; label: string; className: string }
> = {
  present: {
    short: "P",
    label: "Present",
    className: "border-emerald-700 bg-emerald-700 text-white",
  },
  absent: {
    short: "A",
    label: "Absent",
    className: "border-destructive bg-destructive text-white",
  },
  late: {
    short: "L",
    label: "Late",
    className: "border-amber-600 bg-amber-600 text-white",
  },
  excused: {
    short: "E",
    label: "Excused",
    className: "border-slate-500 bg-slate-100 text-slate-800",
  },
};

interface DraftEntry {
  status: AttendanceStatus;
  notes: string;
}

function RollCallEditor({
  cohortId,
  sessionDate,
  roster,
  hasExistingRecords,
  onSaved,
}: {
  cohortId: string;
  sessionDate: string;
  roster: AttendanceRosterItem[];
  hasExistingRecords: boolean;
  onSaved: (message: string) => void;
}) {
  const router = useRouter();
  const [drafts, setDrafts] = useState<Record<string, DraftEntry>>(() => {
    const initial: Record<string, DraftEntry> = {};
    for (const item of roster) {
      initial[item.enrollment_id] = {
        status: item.status,
        notes: item.notes,
      };
    }
    return initial;
  });

  const [expandedNotes, setExpandedNotes] = useState<Record<string, boolean>>(
    () => {
      const initial: Record<string, boolean> = {};
      for (const item of roster) {
        if (item.notes.trim().length > 0) {
          initial[item.enrollment_id] = true;
        }
      }
      return initial;
    }
  );

  const [saveError, setSaveError] = useState<string | null>(null);
  const [isSaving, startSaveTransition] = useTransition();

  const counts = useMemo(() => {
    const totals = { present: 0, absent: 0, late: 0, excused: 0 };
    for (const item of roster) {
      const status = drafts[item.enrollment_id]?.status ?? "present";
      totals[status] += 1;
    }
    return totals;
  }, [drafts, roster]);

  const savedCounts = useMemo(() => {
    const totals = { present: 0, absent: 0, late: 0, excused: 0 };
    for (const item of roster) {
      if (item.hasSavedRecord) {
        totals[item.status] += 1;
      }
    }
    return totals;
  }, [roster]);

  function setTraineeStatus(enrollmentId: string, status: AttendanceStatus) {
    setDrafts((prev) => ({
      ...prev,
      [enrollmentId]: {
        status,
        notes: prev[enrollmentId]?.notes ?? "",
      },
    }));
  }

  function setTraineeNotes(enrollmentId: string, notes: string) {
    setDrafts((prev) => ({
      ...prev,
      [enrollmentId]: {
        status: prev[enrollmentId]?.status ?? "present",
        notes,
      },
    }));
  }

  function toggleNoteField(enrollmentId: string) {
    setExpandedNotes((prev) => ({
      ...prev,
      [enrollmentId]: !prev[enrollmentId],
    }));
  }

  function handleMarkAllPresent() {
    setDrafts((prev) => {
      const next: Record<string, DraftEntry> = {};
      for (const item of roster) {
        next[item.enrollment_id] = {
          status: "present",
          notes: prev[item.enrollment_id]?.notes ?? "",
        };
      }
      return next;
    });
  }

  function handleSave() {
    setSaveError(null);
    startSaveTransition(async () => {
      const payload = {
        cohort_id: cohortId,
        session_date: sessionDate,
        records: roster.map((item) => ({
          enrollment_id: item.enrollment_id,
          status: drafts[item.enrollment_id]?.status ?? "present",
          notes: drafts[item.enrollment_id]?.notes ?? "",
        })),
      };

      const result = await saveBulkAttendanceAction(payload);
      if (!result.ok) {
        setSaveError(result.error);
        return;
      }

      onSaved(
        `Saved attendance for ${result.data?.savedCount ?? roster.length} trainees on ${sessionDate}.`
      );
      router.refresh();
    });
  }

  if (roster.length === 0) {
    return (
      <Card className="rounded-lg border shadow-none">
        <CardContent className="py-10 text-center text-sm text-muted-foreground">
          No active trainee enrollments in this cohort yet. Enroll trainees from{" "}
          <Link href="/trainees" className="font-medium underline">
            Trainees
          </Link>{" "}
          to take attendance.
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4 pb-20 sm:pb-4">
      {/* Loaded Session Banner + Quick Reset */}
      <div className="flex flex-col gap-3 rounded-lg border border-foreground/20 bg-background p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-2.5">
          <ClipboardCheck className="mt-0.5 size-4 shrink-0 text-foreground" />
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="outline" className="font-mono text-xs">
                {sessionDate}
              </Badge>
              <Badge variant={hasExistingRecords ? "default" : "secondary"}>
                {hasExistingRecords ? "Saved Session" : "Not Recorded Yet"}
              </Badge>
            </div>
            <p className="text-sm font-semibold">
              {hasExistingRecords
                ? `Recorded for ${sessionDate} (editing saved session)`
                : `Not yet recorded for ${sessionDate} (all defaulted to Present)`}
            </p>
            {hasExistingRecords ? (
              <p className="text-xs text-muted-foreground">
                Saved summary: {savedCounts.present} Present ·{" "}
                {savedCounts.absent} Absent · {savedCounts.late} Late ·{" "}
                {savedCounts.excused} Excused
              </p>
            ) : (
              <p className="text-xs text-muted-foreground">
                Tap exceptions only (`Absent`, `Late`, `Excused`) and save in
                one action.
              </p>
            )}
          </div>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleMarkAllPresent}
          disabled={isSaving}
          className="h-9 gap-1.5 self-start sm:self-center"
        >
          <RotateCcw className="size-3.5" />
          Mark All Present
        </Button>
      </div>

      {/* Live Count Summary Strip */}
      <div className="grid grid-cols-4 gap-2">
        <div className="rounded-md border bg-background px-3 py-2 text-center">
          <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
            Present
          </p>
          <p className="text-lg font-semibold tabular-nums">{counts.present}</p>
        </div>
        <div className="rounded-md border bg-background px-3 py-2 text-center">
          <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
            Absent
          </p>
          <p className="text-lg font-semibold tabular-nums">{counts.absent}</p>
        </div>
        <div className="rounded-md border bg-background px-3 py-2 text-center">
          <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
            Late
          </p>
          <p className="text-lg font-semibold tabular-nums">{counts.late}</p>
        </div>
        <div className="rounded-md border bg-background px-3 py-2 text-center">
          <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
            Excused
          </p>
          <p className="text-lg font-semibold tabular-nums">{counts.excused}</p>
        </div>
      </div>

      {saveError ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2.5 text-sm text-destructive"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0" />
          <span>{saveError}</span>
        </div>
      ) : null}

      {/* Mobile-First Roster List */}
      <div className="space-y-2.5">
        {roster.map((item, idx) => {
          const entry = drafts[item.enrollment_id] ?? {
            status: "present" as AttendanceStatus,
            notes: "",
          };
          const noteOpen = Boolean(expandedNotes[item.enrollment_id]);

          return (
            <Card
              key={item.enrollment_id}
              className="rounded-lg border shadow-none"
            >
              <CardContent className="space-y-3 p-3.5 sm:p-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex min-w-0 items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs text-muted-foreground tabular-nums">
                          {idx + 1}.
                        </span>
                        <Link
                          href={`/trainees/${item.trainee_id}`}
                          className="truncate text-sm font-semibold hover:underline"
                        >
                          {item.full_name}
                        </Link>
                      </div>
                      <p className="pl-5 font-mono text-xs text-muted-foreground">
                        {item.trainee_code}
                      </p>
                    </div>

                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => toggleNoteField(item.enrollment_id)}
                      className="h-9 gap-1 px-2 text-xs text-muted-foreground sm:hidden"
                      aria-label={`Toggle note for ${item.full_name}`}
                    >
                      <MessageSquarePlus className="size-4" />
                      <span>Note</span>
                    </Button>
                  </div>

                  <div className="flex items-center gap-2">
                    <div
                      className="grid flex-1 grid-cols-4 gap-1.5 sm:w-auto sm:flex-none"
                      role="group"
                      aria-label={`Attendance status for ${item.full_name}`}
                    >
                      {STATUS_BUTTONS.map((btn) => {
                        const isActive = entry.status === btn.value;
                        return (
                          <button
                            key={btn.value}
                            type="button"
                            onClick={() =>
                              setTraineeStatus(item.enrollment_id, btn.value)
                            }
                            aria-pressed={isActive}
                            className={cn(
                              "min-h-11 rounded-md border px-2 text-xs font-semibold transition-colors sm:min-h-9 sm:px-3",
                              isActive
                                ? btn.activeClass
                                : "border-input bg-background text-foreground hover:bg-muted"
                            )}
                          >
                            {btn.label}
                          </button>
                        );
                      })}
                    </div>

                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => toggleNoteField(item.enrollment_id)}
                      className="hidden h-9 gap-1 px-2 text-xs text-muted-foreground sm:inline-flex"
                      aria-label={`Toggle note for ${item.full_name}`}
                    >
                      <MessageSquarePlus className="size-4" />
                      <span>Note</span>
                    </Button>
                  </div>
                </div>

                {noteOpen ? (
                  <div className="pt-1">
                    <Input
                      value={entry.notes}
                      onChange={(e) =>
                        setTraineeNotes(item.enrollment_id, e.target.value)
                      }
                      placeholder="Optional note (e.g., medical excuse, arrived 15m late)..."
                      className="h-10 text-sm"
                      maxLength={500}
                    />
                  </div>
                ) : null}
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Sticky Bottom Save Action Bar */}
      <div className="sticky bottom-3 z-20 rounded-lg border bg-background/95 p-3 backdrop-blur-xs">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="text-xs text-muted-foreground">
            <span className="font-semibold text-foreground">
              {roster.length}
            </span>{" "}
            active trainees ·{" "}
            <span className="font-mono">{sessionDate}</span>
          </div>
          <Button
            type="button"
            onClick={handleSave}
            disabled={isSaving}
            className="h-11 w-full gap-2 sm:h-10 sm:w-auto sm:px-6"
          >
            {isSaving ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                Saving Attendance...
              </>
            ) : (
              <>
                <Save className="size-4" />
                Save Attendance
              </>
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}

export function AttendanceWorkspace({
  userRole,
  branches,
  cohorts,
  selectedBranchId,
  selectedCohortId,
  selectedDate,
  roster,
  hasExistingRecords,
  recentSessions,
  historyMatrix,
}: {
  userRole: UserRole;
  branches: AttendanceBranchOption[];
  cohorts: AttendanceCohortOption[];
  selectedBranchId: string;
  selectedCohortId: string;
  selectedDate: string;
  roster: AttendanceRosterItem[];
  hasExistingRecords: boolean;
  recentSessions: RecentSessionSummary[];
  historyMatrix: AttendanceHistoryMatrix;
}) {
  const router = useRouter();
  const rollCallRef = useRef<HTMLDivElement>(null);
  const [activeTab, setActiveTab] = useState<"take" | "history">("take");
  const [isNavigating, startNavTransition] = useTransition();
  const [savedBanner, setSavedBanner] = useState<string | null>(null);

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

  function navigateTo(params: {
    branch?: string;
    cohort?: string;
    date?: string;
  }) {
    setSavedBanner(null);
    const nextBranch = params.branch ?? selectedBranchId;
    const nextCohort = params.cohort ?? selectedCohortId;
    const nextDate = params.date ?? selectedDate;

    const query = new URLSearchParams();
    if (userRole === "super_admin" && nextBranch && nextBranch !== "all") {
      query.set("branch", nextBranch);
    }
    if (nextCohort) {
      query.set("cohort", nextCohort);
    }
    if (nextDate) {
      query.set("date", nextDate);
    }

    startNavTransition(() => {
      router.push(`/attendance?${query.toString()}`, { scroll: false });
    });
  }

  function handleBranchChange(branchId: string) {
    const cohortsInBranch =
      branchId === "all"
        ? cohorts
        : cohorts.filter((c) => c.branch_id === branchId);
    const nextCohort = cohortsInBranch[0]?.id ?? "";
    navigateTo({ branch: branchId, cohort: nextCohort });
  }

  function handleLoadSessionDate(sessionDate: string) {
    setActiveTab("take");
    navigateTo({ date: sessionDate });
    requestAnimationFrame(() => {
      rollCallRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    });
  }

  const editorKey = `${selectedCohortId}:${selectedDate}:${hasExistingRecords}:${roster
    .map((r) => `${r.enrollment_id}:${r.status}:${r.notes}`)
    .join("|")}`;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-col gap-2 border-b pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Daily Attendance
          </h1>
          <p className="text-sm text-muted-foreground">
            Mobile-first cohort roll call and full session attendance history.
          </p>
        </div>
        {isNavigating ? (
          <Badge variant="outline" className="w-fit gap-1.5">
            <Loader2 className="size-3.5 animate-spin" />
            Loading session...
          </Badge>
        ) : null}
      </div>

      {/* Top Filter Bar */}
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
          <Label htmlFor="attendance-session-date">Session Date (GC)</Label>
          <Input
            id="attendance-session-date"
            type="date"
            value={selectedDate}
            onChange={(e) => {
              if (e.target.value) {
                navigateTo({ date: e.target.value });
              }
            }}
            className="h-10"
          />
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

      {!selectedCohortId ? (
        <Card className="rounded-lg border shadow-none">
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            No active cohorts are available for attendance recording.
          </CardContent>
        </Card>
      ) : (
        <Tabs
          value={activeTab}
          onValueChange={(val) =>
            setActiveTab(val === "history" ? "history" : "take")
          }
          className="space-y-4"
        >
          <TabsList className="h-auto w-full flex-wrap justify-start gap-1 p-1 sm:w-fit">
            <TabsTrigger value="take" className="h-9 gap-1.5 px-3">
              <ClipboardCheck className="size-4" />
              Take Attendance
            </TabsTrigger>
            <TabsTrigger value="history" className="h-9 gap-1.5 px-3">
              <Table2 className="size-4" />
              Attendance Sheet / History ({historyMatrix.dates.length})
            </TabsTrigger>
          </TabsList>

          <TabsContent value="take" className="space-y-6">
            <div ref={rollCallRef} className="scroll-mt-4">
              <RollCallEditor
                key={editorKey}
                cohortId={selectedCohortId}
                sessionDate={selectedDate}
                roster={roster}
                hasExistingRecords={hasExistingRecords}
                onSaved={(msg) => setSavedBanner(msg)}
              />
            </div>

            {/* Recent Sessions History */}
            <Card className="rounded-lg border shadow-none">
              <CardHeader className="border-b pb-3">
                <CardTitle className="flex items-center gap-2 text-base font-semibold">
                  <Calendar className="size-4 text-muted-foreground" />
                  Recent Recorded Sessions
                </CardTitle>
                <CardDescription>
                  Last {recentSessions.length} recorded attendance dates for
                  this cohort. Click Load / Edit to jump to a session.
                </CardDescription>
              </CardHeader>
              <CardContent className="p-0">
                {recentSessions.length === 0 ? (
                  <p className="px-4 py-6 text-center text-sm text-muted-foreground">
                    No attendance sessions have been recorded for this cohort
                    yet.
                  </p>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Date (GC)</TableHead>
                        <TableHead>Present</TableHead>
                        <TableHead>Absent</TableHead>
                        <TableHead>Late</TableHead>
                        <TableHead>Excused</TableHead>
                        <TableHead className="text-right">Action</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {recentSessions.map((session) => {
                        const isLoaded = session.session_date === selectedDate;
                        return (
                          <TableRow
                            key={session.session_date}
                            className={cn(isLoaded ? "bg-muted/40" : "")}
                          >
                            <TableCell className="font-mono text-xs font-semibold">
                              {session.session_date}
                            </TableCell>
                            <TableCell className="tabular-nums">
                              {session.present}
                            </TableCell>
                            <TableCell className="tabular-nums">
                              {session.absent}
                            </TableCell>
                            <TableCell className="tabular-nums">
                              {session.late}
                            </TableCell>
                            <TableCell className="tabular-nums">
                              {session.excused}
                            </TableCell>
                            <TableCell className="text-right">
                              <Button
                                type="button"
                                variant={isLoaded ? "secondary" : "outline"}
                                size="sm"
                                onClick={() =>
                                  handleLoadSessionDate(session.session_date)
                                }
                              >
                                {isLoaded ? "Loaded" : "Load / Edit"}
                              </Button>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="history">
            <Card className="rounded-lg border shadow-none">
              <CardHeader className="space-y-3 border-b pb-4">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <CardTitle className="text-base font-semibold">
                      Cohort Attendance Sheet
                    </CardTitle>
                    <CardDescription>
                      Trainees × recorded session dates (newest first). Click
                      any date column header to edit that session.
                    </CardDescription>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    {(["present", "absent", "late", "excused"] as const).map(
                      (statusKey) => {
                        const info = MATRIX_BADGE_MAP[statusKey];
                        return (
                          <span
                            key={statusKey}
                            className="inline-flex items-center gap-1 text-muted-foreground"
                          >
                            <span
                              className={cn(
                                "inline-flex size-5 items-center justify-center rounded border font-mono text-[10px] font-bold",
                                info.className
                              )}
                            >
                              {info.short}
                            </span>
                            <span>{info.label}</span>
                          </span>
                        );
                      }
                    )}
                  </div>
                </div>
              </CardHeader>

              <CardContent className="p-0">
                {historyMatrix.dates.length === 0 ||
                historyMatrix.rows.length === 0 ? (
                  <p className="px-4 py-10 text-center text-sm text-muted-foreground">
                    No attendance history recorded for this cohort yet.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-sm">
                      <thead>
                        <tr className="border-b bg-muted/30">
                          <th className="sticky left-0 z-10 min-w-48 border-r bg-background px-3 py-2.5 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                            Trainee
                          </th>
                          <th className="min-w-28 border-r px-3 py-2.5 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                            Rate %
                          </th>
                          {historyMatrix.dates.map((dateStr) => {
                            const isCurrent = dateStr === selectedDate;
                            return (
                              <th
                                key={dateStr}
                                className={cn(
                                  "min-w-24 border-r px-2 py-2 text-center last:border-r-0",
                                  isCurrent ? "bg-muted/60" : ""
                                )}
                              >
                                <button
                                  type="button"
                                  onClick={() => handleLoadSessionDate(dateStr)}
                                  title={`Load and edit attendance for ${dateStr}`}
                                  className="inline-flex items-center gap-1 rounded px-1.5 py-1 font-mono text-xs font-semibold transition-colors hover:bg-muted"
                                >
                                  <span>{dateStr}</span>
                                  <Pencil className="size-3 text-muted-foreground" />
                                </button>
                              </th>
                            );
                          })}
                        </tr>
                      </thead>
                      <tbody>
                        {historyMatrix.rows.map((row) => (
                          <tr
                            key={row.enrollment_id}
                            className="border-b last:border-b-0 hover:bg-muted/20"
                          >
                            <td className="sticky left-0 z-10 border-r bg-background px-3 py-2.5">
                              <div className="min-w-0">
                                <Link
                                  href={`/trainees/${row.trainee_id}`}
                                  className="block truncate font-medium hover:underline"
                                >
                                  {row.full_name}
                                </Link>
                                <div className="flex items-center gap-1.5">
                                  <span className="font-mono text-[11px] text-muted-foreground">
                                    {row.trainee_code}
                                  </span>
                                  {row.enrollment_status !== "active" ? (
                                    <Badge
                                      variant="outline"
                                      className="h-4 px-1 text-[10px] capitalize"
                                    >
                                      {row.enrollment_status.replace("_", " ")}
                                    </Badge>
                                  ) : null}
                                </div>
                              </div>
                            </td>
                            <td className="border-r px-3 py-2.5 font-mono text-xs tabular-nums">
                              <span className="font-semibold">
                                {row.attendance_rate}%
                              </span>
                              <span className="ml-1 text-muted-foreground">
                                ({row.attended_sessions}/{row.total_sessions})
                              </span>
                            </td>
                            {historyMatrix.dates.map((dateStr) => {
                              const status = row.records_by_date[dateStr];
                              const info = status
                                ? MATRIX_BADGE_MAP[status]
                                : null;
                              const isCurrent = dateStr === selectedDate;
                              return (
                                <td
                                  key={dateStr}
                                  className={cn(
                                    "border-r px-2 py-2.5 text-center last:border-r-0",
                                    isCurrent ? "bg-muted/30" : ""
                                  )}
                                >
                                  {info ? (
                                    <span
                                      title={`${row.full_name} (${dateStr}): ${info.label}`}
                                      className={cn(
                                        "inline-flex size-6 items-center justify-center rounded border font-mono text-[11px] font-bold",
                                        info.className
                                      )}
                                    >
                                      {info.short}
                                    </span>
                                  ) : (
                                    <span className="text-xs text-muted-foreground">
                                      —
                                    </span>
                                  )}
                                </td>
                              );
                            })}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      )}
    </div>
  );
}
