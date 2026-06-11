"use client";

import { Fragment, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronRight,
  Loader2,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import {
  createCourseAction,
  createModuleAction,
  deleteModuleAction,
  moveModuleAction,
  toggleCourseActiveAction,
  updateCourseAction,
  updateModuleAction,
} from "@/app/(dashboard)/admin/actions";
import {
  courseFormSchema,
  moduleFormSchema,
  type CourseFormInput,
  type ModuleFormInput,
} from "@/lib/validations/admin";
import type { CourseModuleRow, CourseWithModules } from "./types";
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";

export function CoursesTab({ courses }: { courses: CourseWithModules[] }) {
  const router = useRouter();
  const [expandedCourseId, setExpandedCourseId] = useState<string | null>(
    courses[0]?.id ?? null
  );
  const [courseDialogOpen, setCourseDialogOpen] = useState(false);
  const [editingCourse, setEditingCourse] = useState<CourseWithModules | null>(
    null
  );
  const [courseServerError, setCourseServerError] = useState<string | null>(
    null
  );

  const [moduleDialogOpen, setModuleDialogOpen] = useState(false);
  const [moduleCourseId, setModuleCourseId] = useState<string | null>(null);
  const [editingModule, setEditingModule] = useState<CourseModuleRow | null>(
    null
  );
  const [moduleServerError, setModuleServerError] = useState<string | null>(
    null
  );

  const [actionError, setActionError] = useState<string | null>(null);
  const [isMutating, startMutation] = useTransition();

  const courseForm = useForm<CourseFormInput>({
    resolver: zodResolver(courseFormSchema),
    defaultValues: {
      code: "",
      title: "",
      description: "",
      is_active: true,
    },
  });

  const moduleForm = useForm<ModuleFormInput>({
    resolver: zodResolver(moduleFormSchema),
    defaultValues: {
      title: "",
      description: "",
      max_practical_score: 100,
      max_theoretical_score: 100,
    },
  });

  const courseIsActive = courseForm.watch("is_active");

  function openCreateCourse() {
    setEditingCourse(null);
    setCourseServerError(null);
    courseForm.reset({
      code: "",
      title: "",
      description: "",
      is_active: true,
    });
    setCourseDialogOpen(true);
  }

  function openEditCourse(course: CourseWithModules) {
    setEditingCourse(course);
    setCourseServerError(null);
    courseForm.reset({
      code: course.code,
      title: course.title,
      description: course.description ?? "",
      is_active: course.is_active,
    });
    setCourseDialogOpen(true);
  }

  async function onSubmitCourse(values: CourseFormInput) {
    setCourseServerError(null);
    const result = editingCourse
      ? await updateCourseAction({ ...values, id: editingCourse.id })
      : await createCourseAction(values);

    if (!result.ok) {
      setCourseServerError(result.error);
      return;
    }

    if (!editingCourse && result.data) {
      setExpandedCourseId(result.data.id);
    }

    setCourseDialogOpen(false);
    router.refresh();
  }

  function handleToggleCourseActive(course: CourseWithModules) {
    setActionError(null);
    startMutation(async () => {
      const result = await toggleCourseActiveAction({
        id: course.id,
        is_active: !course.is_active,
      });
      if (!result.ok) {
        setActionError(result.error);
        return;
      }
      router.refresh();
    });
  }

  function openCreateModule(courseId: string) {
    setModuleCourseId(courseId);
    setEditingModule(null);
    setModuleServerError(null);
    moduleForm.reset({
      title: "",
      description: "",
      max_practical_score: 100,
      max_theoretical_score: 100,
    });
    setModuleDialogOpen(true);
  }

  function openEditModule(courseId: string, mod: CourseModuleRow) {
    setModuleCourseId(courseId);
    setEditingModule(mod);
    setModuleServerError(null);
    moduleForm.reset({
      title: mod.title,
      description: mod.description ?? "",
      max_practical_score: Number(mod.max_practical_score),
      max_theoretical_score: Number(mod.max_theoretical_score),
    });
    setModuleDialogOpen(true);
  }

  async function onSubmitModule(values: ModuleFormInput) {
    setModuleServerError(null);
    if (!moduleCourseId && !editingModule) return;

    const result = editingModule
      ? await updateModuleAction({ ...values, id: editingModule.id })
      : await createModuleAction({ ...values, course_id: moduleCourseId! });

    if (!result.ok) {
      setModuleServerError(result.error);
      return;
    }

    setModuleDialogOpen(false);
    router.refresh();
  }

  function handleMoveModule(moduleId: string, direction: "up" | "down") {
    setActionError(null);
    startMutation(async () => {
      const result = await moveModuleAction({ id: moduleId, direction });
      if (!result.ok) {
        setActionError(result.error);
        return;
      }
      router.refresh();
    });
  }

  function handleDeleteModule(moduleId: string) {
    setActionError(null);
    startMutation(async () => {
      const result = await deleteModuleAction({ id: moduleId });
      if (!result.ok) {
        setActionError(result.error);
        return;
      }
      router.refresh();
    });
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">
            Courses &amp; Modules
          </h2>
          <p className="text-sm text-muted-foreground">
            Click any course row to expand and manage its ordered modules.
          </p>
        </div>
        <Button onClick={openCreateCourse} className="h-10 gap-2">
          <Plus className="size-4" />
          Add Course
        </Button>
      </div>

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
              <TableHead className="w-10" />
              <TableHead>Code</TableHead>
              <TableHead>Course Title</TableHead>
              <TableHead>Modules</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {courses.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={6}
                  className="py-8 text-center text-muted-foreground"
                >
                  No courses created yet. Add your first training course.
                </TableCell>
              </TableRow>
            ) : (
              courses.map((course) => {
                const isExpanded = expandedCourseId === course.id;
                const sortedModules = [...course.course_modules].sort(
                  (a, b) => a.sort_order - b.sort_order
                );

                return (
                  <Fragment key={course.id}>
                    <TableRow
                      className="cursor-pointer"
                      onClick={() =>
                        setExpandedCourseId(isExpanded ? null : course.id)
                      }
                    >
                      <TableCell>
                        {isExpanded ? (
                          <ChevronDown className="size-4 text-muted-foreground" />
                        ) : (
                          <ChevronRight className="size-4 text-muted-foreground" />
                        )}
                      </TableCell>
                      <TableCell className="font-mono text-xs font-semibold">
                        {course.code}
                      </TableCell>
                      <TableCell className="font-medium">
                        {course.title}
                      </TableCell>
                      <TableCell className="tabular-nums text-muted-foreground">
                        {sortedModules.length}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={course.is_active ? "default" : "secondary"}
                        >
                          {course.is_active ? "Active" : "Inactive"}
                        </Badge>
                      </TableCell>
                      <TableCell
                        className="text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="flex justify-end gap-2">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => openEditCourse(course)}
                          >
                            <Pencil className="size-3.5" />
                            Edit
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={isMutating}
                            onClick={() => handleToggleCourseActive(course)}
                          >
                            {course.is_active ? "Deactivate" : "Activate"}
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>

                    {isExpanded ? (
                      <TableRow className="bg-muted/25 hover:bg-muted/25">
                        <TableCell colSpan={6} className="p-4">
                          <div className="space-y-3 rounded-md border bg-background p-4">
                            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                              <div>
                                <p className="text-sm font-semibold">
                                  Ordered Modules — {course.title}
                                </p>
                                {course.description ? (
                                  <p className="text-xs text-muted-foreground">
                                    {course.description}
                                  </p>
                                ) : null}
                              </div>
                              <Button
                                type="button"
                                size="sm"
                                className="gap-1.5"
                                onClick={() => openCreateModule(course.id)}
                              >
                                <Plus className="size-3.5" />
                                Add Module
                              </Button>
                            </div>

                            {sortedModules.length === 0 ? (
                              <p className="rounded-md border border-dashed py-4 text-center text-xs text-muted-foreground">
                                No modules defined for this course yet.
                              </p>
                            ) : (
                              <div className="rounded-md border">
                                <Table>
                                  <TableHeader>
                                    <TableRow>
                                      <TableHead className="w-16">
                                        Order
                                      </TableHead>
                                      <TableHead>Module Title</TableHead>
                                      <TableHead>Max Practical</TableHead>
                                      <TableHead>Max Theoretical</TableHead>
                                      <TableHead className="text-right">
                                        Actions
                                      </TableHead>
                                    </TableRow>
                                  </TableHeader>
                                  <TableBody>
                                    {sortedModules.map((mod, idx) => (
                                      <TableRow key={mod.id}>
                                        <TableCell className="font-mono text-xs tabular-nums">
                                          #{mod.sort_order}
                                        </TableCell>
                                        <TableCell className="font-medium">
                                          {mod.title}
                                        </TableCell>
                                        <TableCell className="tabular-nums text-muted-foreground">
                                          {mod.max_practical_score}
                                        </TableCell>
                                        <TableCell className="tabular-nums text-muted-foreground">
                                          {mod.max_theoretical_score}
                                        </TableCell>
                                        <TableCell className="text-right">
                                          <div className="flex justify-end gap-1.5">
                                            <Button
                                              type="button"
                                              variant="outline"
                                              size="icon-sm"
                                              aria-label="Move module up"
                                              disabled={idx === 0 || isMutating}
                                              onClick={() =>
                                                handleMoveModule(mod.id, "up")
                                              }
                                            >
                                              <ArrowUp className="size-3.5" />
                                            </Button>
                                            <Button
                                              type="button"
                                              variant="outline"
                                              size="icon-sm"
                                              aria-label="Move module down"
                                              disabled={
                                                idx ===
                                                  sortedModules.length - 1 ||
                                                isMutating
                                              }
                                              onClick={() =>
                                                handleMoveModule(mod.id, "down")
                                              }
                                            >
                                              <ArrowDown className="size-3.5" />
                                            </Button>
                                            <Button
                                              type="button"
                                              variant="outline"
                                              size="sm"
                                              disabled={isMutating}
                                              onClick={() =>
                                                openEditModule(course.id, mod)
                                              }
                                            >
                                              <Pencil className="size-3.5" />
                                              Edit
                                            </Button>
                                            <Button
                                              type="button"
                                              variant="destructive"
                                              size="icon-sm"
                                              aria-label="Delete module"
                                              disabled={isMutating}
                                              onClick={() =>
                                                handleDeleteModule(mod.id)
                                              }
                                            >
                                              <Trash2 className="size-3.5" />
                                            </Button>
                                          </div>
                                        </TableCell>
                                      </TableRow>
                                    ))}
                                  </TableBody>
                                </Table>
                              </div>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    ) : null}
                  </Fragment>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>

      {/* Course Create / Edit Dialog */}
      <Dialog open={courseDialogOpen} onOpenChange={setCourseDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editingCourse ? "Edit Course" : "Create Course"}
            </DialogTitle>
            <DialogDescription>
              Define a training track and its uppercase course code.
            </DialogDescription>
          </DialogHeader>

          <form
            onSubmit={courseForm.handleSubmit(onSubmitCourse)}
            className="space-y-4"
          >
            {courseServerError ? (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
              >
                <AlertCircle className="mt-0.5 size-4 shrink-0" />
                <span>{courseServerError}</span>
              </div>
            ) : null}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="course-code">Code</Label>
                <Input
                  id="course-code"
                  placeholder="TAILOR101"
                  maxLength={10}
                  className="font-mono uppercase"
                  {...courseForm.register("code", {
                    onChange: (e) => {
                      e.target.value = e.target.value.toUpperCase();
                    },
                  })}
                />
                {courseForm.formState.errors.code ? (
                  <p className="text-xs text-destructive">
                    {courseForm.formState.errors.code.message}
                  </p>
                ) : null}
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="course-title">Course Title</Label>
                <Input
                  id="course-title"
                  placeholder="Garment & Tailoring"
                  {...courseForm.register("title")}
                />
                {courseForm.formState.errors.title ? (
                  <p className="text-xs text-destructive">
                    {courseForm.formState.errors.title.message}
                  </p>
                ) : null}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="course-description">Description (optional)</Label>
              <Textarea
                id="course-description"
                rows={3}
                placeholder="Course objectives and scope..."
                {...courseForm.register("description")}
              />
              {courseForm.formState.errors.description ? (
                <p className="text-xs text-destructive">
                  {courseForm.formState.errors.description.message}
                </p>
              ) : null}
            </div>

            <label className="flex cursor-pointer items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={courseIsActive}
                onChange={(e) =>
                  courseForm.setValue("is_active", e.target.checked)
                }
                className="size-4 rounded border-input"
              />
              <span>Course is active</span>
            </label>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setCourseDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={courseForm.formState.isSubmitting}
              >
                {courseForm.formState.isSubmitting ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    Saving...
                  </>
                ) : editingCourse ? (
                  "Save Changes"
                ) : (
                  "Create Course"
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Module Create / Edit Dialog */}
      <Dialog open={moduleDialogOpen} onOpenChange={setModuleDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editingModule ? "Edit Module" : "Add Module"}
            </DialogTitle>
            <DialogDescription>
              Configure module title and maximum practical/theoretical scores.
            </DialogDescription>
          </DialogHeader>

          <form
            onSubmit={moduleForm.handleSubmit(onSubmitModule)}
            className="space-y-4"
          >
            {moduleServerError ? (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
              >
                <AlertCircle className="mt-0.5 size-4 shrink-0" />
                <span>{moduleServerError}</span>
              </div>
            ) : null}

            <div className="space-y-1.5">
              <Label htmlFor="module-title">Module Title</Label>
              <Input
                id="module-title"
                placeholder="Safety & Machine Setup"
                {...moduleForm.register("title")}
              />
              {moduleForm.formState.errors.title ? (
                <p className="text-xs text-destructive">
                  {moduleForm.formState.errors.title.message}
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="module-description">Description (optional)</Label>
              <Textarea
                id="module-description"
                rows={2}
                placeholder="Topics covered in this module..."
                {...moduleForm.register("description")}
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="module-practical">Max Practical Score</Label>
                <Input
                  id="module-practical"
                  type="number"
                  step="0.01"
                  min={1}
                  max={999.99}
                  {...moduleForm.register("max_practical_score", {
                    valueAsNumber: true,
                  })}
                />
                {moduleForm.formState.errors.max_practical_score ? (
                  <p className="text-xs text-destructive">
                    {moduleForm.formState.errors.max_practical_score.message}
                  </p>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="module-theoretical">
                  Max Theoretical Score
                </Label>
                <Input
                  id="module-theoretical"
                  type="number"
                  step="0.01"
                  min={1}
                  max={999.99}
                  {...moduleForm.register("max_theoretical_score", {
                    valueAsNumber: true,
                  })}
                />
                {moduleForm.formState.errors.max_theoretical_score ? (
                  <p className="text-xs text-destructive">
                    {moduleForm.formState.errors.max_theoretical_score.message}
                  </p>
                ) : null}
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setModuleDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={moduleForm.formState.isSubmitting}
              >
                {moduleForm.formState.isSubmitting ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    Saving...
                  </>
                ) : editingModule ? (
                  "Save Module"
                ) : (
                  "Add Module"
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
