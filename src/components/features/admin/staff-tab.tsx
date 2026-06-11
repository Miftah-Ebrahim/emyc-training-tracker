"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle, Loader2, Pencil, Plus } from "lucide-react";
import {
  createStaffAction,
  toggleStaffActiveAction,
  updateStaffAction,
} from "@/app/(dashboard)/admin/actions";
import {
  createStaffSchema,
  updateStaffSchema,
  type CreateStaffInput,
  type UpdateStaffInput,
} from "@/lib/validations/admin";
import type { BranchRow, ProfileWithBranch } from "./types";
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

const ROLE_LABELS: Record<"trainer" | "super_admin", string> = {
  trainer: "Trainer",
  super_admin: "Super Admin",
};

export function StaffTab({
  staff,
  branches,
  currentUserId,
}: {
  staff: ProfileWithBranch[];
  branches: BranchRow[];
  currentUserId: string;
}) {
  const router = useRouter();
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [createServerError, setCreateServerError] = useState<string | null>(
    null
  );

  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [editingProfile, setEditingProfile] =
    useState<ProfileWithBranch | null>(null);
  const [editServerError, setEditServerError] = useState<string | null>(null);

  const [actionError, setActionError] = useState<string | null>(null);
  const [isToggling, startToggleTransition] = useTransition();

  const branchLabels = useMemo(
    () => new Map(branches.map((b) => [b.id, `${b.name} (${b.code})`])),
    [branches]
  );

  const createForm = useForm<CreateStaffInput>({
    resolver: zodResolver(createStaffSchema),
    defaultValues: {
      full_name: "",
      email: "",
      password: "",
      phone: "",
      role: "trainer",
      branch_id: "",
    },
  });

  const editForm = useForm<UpdateStaffInput>({
    resolver: zodResolver(updateStaffSchema),
    defaultValues: {
      id: "",
      full_name: "",
      phone: "",
      role: "trainer",
      branch_id: "",
      is_active: true,
    },
  });

  const createRole = createForm.watch("role");
  const createBranchId = createForm.watch("branch_id") ?? "";
  const editRole = editForm.watch("role");
  const editBranchId = editForm.watch("branch_id") ?? "";
  const editIsActive = editForm.watch("is_active");

  function openCreateDialog() {
    setCreateServerError(null);
    const defaultBranchId =
      branches.find((b) => b.is_active)?.id ?? branches[0]?.id ?? "";
    createForm.reset({
      full_name: "",
      email: "",
      password: "",
      phone: "",
      role: "trainer",
      branch_id: defaultBranchId,
    });
    setCreateDialogOpen(true);
  }

  function openEditDialog(profile: ProfileWithBranch) {
    setEditingProfile(profile);
    setEditServerError(null);
    editForm.reset({
      id: profile.id,
      full_name: profile.full_name,
      phone: profile.phone ?? "",
      role: profile.role,
      branch_id: profile.branch_id ?? "",
      is_active: profile.is_active,
    });
    setEditDialogOpen(true);
  }

  async function onCreateSubmit(values: CreateStaffInput) {
    setCreateServerError(null);
    const result = await createStaffAction({
      ...values,
      branch_id: values.role === "super_admin" ? null : values.branch_id,
    });

    if (!result.ok) {
      setCreateServerError(result.error);
      return;
    }

    setCreateDialogOpen(false);
    router.refresh();
  }

  async function onEditSubmit(values: UpdateStaffInput) {
    setEditServerError(null);
    const result = await updateStaffAction({
      ...values,
      branch_id: values.role === "super_admin" ? null : values.branch_id,
    });

    if (!result.ok) {
      setEditServerError(result.error);
      return;
    }

    setEditDialogOpen(false);
    router.refresh();
  }

  function handleToggleActive(profile: ProfileWithBranch) {
    setActionError(null);
    startToggleTransition(async () => {
      const result = await toggleStaffActiveAction({
        id: profile.id,
        is_active: !profile.is_active,
      });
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
            Staff &amp; Trainers
          </h2>
          <p className="text-sm text-muted-foreground">
            Provision Trainer and Super Admin accounts and manage branch
            assignments.
          </p>
        </div>
        <Button onClick={openCreateDialog} className="h-10 gap-2">
          <Plus className="size-4" />
          Provision Staff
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
              <TableHead>Full Name</TableHead>
              <TableHead>Role</TableHead>
              <TableHead>Assigned Branch</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Phone</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {staff.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={7}
                  className="py-8 text-center text-muted-foreground"
                >
                  No staff profiles found.
                </TableCell>
              </TableRow>
            ) : (
              staff.map((member) => {
                const isSelf = member.id === currentUserId;
                return (
                  <TableRow key={member.id}>
                    <TableCell className="font-medium">
                      {member.full_name}
                      {isSelf ? (
                        <span className="ml-2 text-xs text-muted-foreground">
                          (You)
                        </span>
                      ) : null}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          member.role === "super_admin" ? "default" : "secondary"
                        }
                      >
                        {ROLE_LABELS[member.role]}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {member.role === "super_admin"
                        ? "All Branches"
                        : member.branch
                          ? `${member.branch.name} (${member.branch.code})`
                          : "Unassigned"}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {member.email}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {member.phone || "—"}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={member.is_active ? "default" : "secondary"}
                      >
                        {member.is_active ? "Active" : "Inactive"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => openEditDialog(member)}
                        >
                          <Pencil className="size-3.5" />
                          Edit
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={isToggling || (isSelf && member.is_active)}
                          title={
                            isSelf && member.is_active
                              ? "You cannot deactivate your own account"
                              : undefined
                          }
                          onClick={() => handleToggleActive(member)}
                        >
                          {member.is_active ? "Deactivate" : "Activate"}
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>

      {/* Create Staff Dialog */}
      <Dialog open={createDialogOpen} onOpenChange={setCreateDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Provision Staff Account</DialogTitle>
            <DialogDescription>
              Creates a confirmed Supabase Auth user and linked staff profile.
            </DialogDescription>
          </DialogHeader>

          <form
            onSubmit={createForm.handleSubmit(onCreateSubmit)}
            className="space-y-4"
          >
            {createServerError ? (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
              >
                <AlertCircle className="mt-0.5 size-4 shrink-0" />
                <span>{createServerError}</span>
              </div>
            ) : null}

            <div className="space-y-1.5">
              <Label htmlFor="staff-create-name">Full Name</Label>
              <Input
                id="staff-create-name"
                placeholder="Abebe Kebede"
                {...createForm.register("full_name")}
              />
              {createForm.formState.errors.full_name ? (
                <p className="text-xs text-destructive">
                  {createForm.formState.errors.full_name.message}
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="staff-create-email">Email</Label>
              <Input
                id="staff-create-email"
                type="email"
                placeholder="trainer@emyc.org"
                {...createForm.register("email")}
              />
              {createForm.formState.errors.email ? (
                <p className="text-xs text-destructive">
                  {createForm.formState.errors.email.message}
                </p>
              ) : null}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="staff-create-password">
                  Temporary Password
                </Label>
                <Input
                  id="staff-create-password"
                  type="password"
                  placeholder="Min 8 characters"
                  {...createForm.register("password")}
                />
                {createForm.formState.errors.password ? (
                  <p className="text-xs text-destructive">
                    {createForm.formState.errors.password.message}
                  </p>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="staff-create-phone">Phone (optional)</Label>
                <Input
                  id="staff-create-phone"
                  placeholder="+251..."
                  {...createForm.register("phone")}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Role</Label>
              <Select
                value={createRole}
                onValueChange={(value) => {
                  const nextRole =
                    value === "super_admin" ? "super_admin" : "trainer";
                  createForm.setValue("role", nextRole, {
                    shouldValidate: true,
                  });
                  if (nextRole === "super_admin") {
                    createForm.setValue("branch_id", null, {
                      shouldValidate: true,
                    });
                  }
                }}
              >
                <SelectTrigger className="w-full">
                  <SelectValue>
                    {(value: "trainer" | "super_admin" | null) =>
                      value ? ROLE_LABELS[value] : "Select role"
                    }
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="trainer">Trainer</SelectItem>
                  <SelectItem value="super_admin">Super Admin</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {createRole === "trainer" ? (
              <div className="space-y-1.5">
                <Label>Assigned Branch</Label>
                <Select
                  value={createBranchId}
                  onValueChange={(value) =>
                    createForm.setValue("branch_id", value ?? "", {
                      shouldValidate: true,
                    })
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
                {createForm.formState.errors.branch_id ? (
                  <p className="text-xs text-destructive">
                    {createForm.formState.errors.branch_id.message}
                  </p>
                ) : null}
              </div>
            ) : null}

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setCreateDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={createForm.formState.isSubmitting}
              >
                {createForm.formState.isSubmitting ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    Provisioning...
                  </>
                ) : (
                  "Create Staff Account"
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Edit Staff Dialog */}
      <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Edit Staff Member</DialogTitle>
            <DialogDescription>
              {editingProfile?.email ?? ""}
            </DialogDescription>
          </DialogHeader>

          <form
            onSubmit={editForm.handleSubmit(onEditSubmit)}
            className="space-y-4"
          >
            {editServerError ? (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
              >
                <AlertCircle className="mt-0.5 size-4 shrink-0" />
                <span>{editServerError}</span>
              </div>
            ) : null}

            <div className="space-y-1.5">
              <Label htmlFor="staff-edit-name">Full Name</Label>
              <Input
                id="staff-edit-name"
                {...editForm.register("full_name")}
              />
              {editForm.formState.errors.full_name ? (
                <p className="text-xs text-destructive">
                  {editForm.formState.errors.full_name.message}
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="staff-edit-phone">Phone (optional)</Label>
              <Input id="staff-edit-phone" {...editForm.register("phone")} />
            </div>

            <div className="space-y-1.5">
              <Label>Role</Label>
              <Select
                value={editRole}
                disabled={editingProfile?.id === currentUserId}
                onValueChange={(value) => {
                  const nextRole =
                    value === "super_admin" ? "super_admin" : "trainer";
                  editForm.setValue("role", nextRole, {
                    shouldValidate: true,
                  });
                  if (nextRole === "super_admin") {
                    editForm.setValue("branch_id", null, {
                      shouldValidate: true,
                    });
                  }
                }}
              >
                <SelectTrigger className="w-full">
                  <SelectValue>
                    {(value: "trainer" | "super_admin" | null) =>
                      value ? ROLE_LABELS[value] : "Select role"
                    }
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="trainer">Trainer</SelectItem>
                  <SelectItem value="super_admin">Super Admin</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {editRole === "trainer" ? (
              <div className="space-y-1.5">
                <Label>Assigned Branch</Label>
                <Select
                  value={editBranchId}
                  onValueChange={(value) =>
                    editForm.setValue("branch_id", value ?? "", {
                      shouldValidate: true,
                    })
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
                {editForm.formState.errors.branch_id ? (
                  <p className="text-xs text-destructive">
                    {editForm.formState.errors.branch_id.message}
                  </p>
                ) : null}
              </div>
            ) : null}

            <label className="flex cursor-pointer items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={editIsActive}
                disabled={editingProfile?.id === currentUserId}
                onChange={(e) =>
                  editForm.setValue("is_active", e.target.checked)
                }
                className="size-4 rounded border-input"
              />
              <span>Account is active</span>
            </label>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={editForm.formState.isSubmitting}
              >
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
    </div>
  );
}
