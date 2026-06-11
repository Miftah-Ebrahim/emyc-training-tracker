"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle, Loader2, Pencil, Plus } from "lucide-react";
import {
  createBranchAction,
  toggleBranchActiveAction,
  updateBranchAction,
} from "@/app/(dashboard)/admin/actions";
import {
  branchFormSchema,
  type BranchFormInput,
} from "@/lib/validations/admin";
import type { BranchRow } from "./types";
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

export function BranchesTab({ branches }: { branches: BranchRow[] }) {
  const router = useRouter();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingBranch, setEditingBranch] = useState<BranchRow | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [isToggling, startToggleTransition] = useTransition();

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<BranchFormInput>({
    resolver: zodResolver(branchFormSchema),
    defaultValues: {
      code: "",
      name: "",
      city: "",
      address: "",
      is_active: true,
    },
  });

  const isActiveValue = watch("is_active");

  function openCreateDialog() {
    setEditingBranch(null);
    setServerError(null);
    reset({
      code: "",
      name: "",
      city: "",
      address: "",
      is_active: true,
    });
    setDialogOpen(true);
  }

  function openEditDialog(branch: BranchRow) {
    setEditingBranch(branch);
    setServerError(null);
    reset({
      code: branch.code,
      name: branch.name,
      city: branch.city ?? "",
      address: branch.address ?? "",
      is_active: branch.is_active,
    });
    setDialogOpen(true);
  }

  async function onSubmit(values: BranchFormInput) {
    setServerError(null);
    const result = editingBranch
      ? await updateBranchAction({ ...values, id: editingBranch.id })
      : await createBranchAction(values);

    if (!result.ok) {
      setServerError(result.error);
      return;
    }

    setDialogOpen(false);
    router.refresh();
  }

  function handleToggleActive(branch: BranchRow) {
    setActionError(null);
    startToggleTransition(async () => {
      const result = await toggleBranchActiveAction({
        id: branch.id,
        is_active: !branch.is_active,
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
          <h2 className="text-lg font-semibold tracking-tight">Branches</h2>
          <p className="text-sm text-muted-foreground">
            Manage EMYC training center branches and short codes.
          </p>
        </div>
        <Button onClick={openCreateDialog} className="h-10 gap-2">
          <Plus className="size-4" />
          Add Branch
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
              <TableHead>Code</TableHead>
              <TableHead>Branch Name</TableHead>
              <TableHead>City</TableHead>
              <TableHead>Address</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {branches.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={6}
                  className="py-8 text-center text-muted-foreground"
                >
                  No branches created yet. Add your first branch to begin.
                </TableCell>
              </TableRow>
            ) : (
              branches.map((branch) => (
                <TableRow key={branch.id}>
                  <TableCell className="font-mono text-xs font-semibold">
                    {branch.code}
                  </TableCell>
                  <TableCell className="font-medium">{branch.name}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {branch.city || "—"}
                  </TableCell>
                  <TableCell className="max-w-xs truncate text-muted-foreground">
                    {branch.address || "—"}
                  </TableCell>
                  <TableCell>
                    <Badge variant={branch.is_active ? "default" : "secondary"}>
                      {branch.is_active ? "Active" : "Inactive"}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => openEditDialog(branch)}
                      >
                        <Pencil className="size-3.5" />
                        Edit
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={isToggling}
                        onClick={() => handleToggleActive(branch)}
                      >
                        {branch.is_active ? "Deactivate" : "Activate"}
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
              {editingBranch ? "Edit Branch" : "Create Branch"}
            </DialogTitle>
            <DialogDescription>
              Branch codes are used in automatic trainee IDs (EMYC-CODE-YY-NNNN).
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

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="branch-code">Code</Label>
                <Input
                  id="branch-code"
                  placeholder="ADD"
                  maxLength={6}
                  className="font-mono uppercase"
                  {...register("code", {
                    onChange: (e) => {
                      e.target.value = e.target.value.toUpperCase();
                    },
                  })}
                />
                {errors.code ? (
                  <p className="text-xs text-destructive">
                    {errors.code.message}
                  </p>
                ) : null}
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="branch-name">Branch Name</Label>
                <Input
                  id="branch-name"
                  placeholder="Addis Ababa Center"
                  {...register("name")}
                />
                {errors.name ? (
                  <p className="text-xs text-destructive">
                    {errors.name.message}
                  </p>
                ) : null}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="branch-city">City (optional)</Label>
              <Input
                id="branch-city"
                placeholder="Addis Ababa"
                {...register("city")}
              />
              {errors.city ? (
                <p className="text-xs text-destructive">
                  {errors.city.message}
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="branch-address">Address (optional)</Label>
              <Input
                id="branch-address"
                placeholder="Street / District"
                {...register("address")}
              />
              {errors.address ? (
                <p className="text-xs text-destructive">
                  {errors.address.message}
                </p>
              ) : null}
            </div>

            <label className="flex cursor-pointer items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={isActiveValue}
                onChange={(e) => setValue("is_active", e.target.checked)}
                className="size-4 rounded border-input"
              />
              <span>Branch is active</span>
            </label>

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
                ) : editingBranch ? (
                  "Save Changes"
                ) : (
                  "Create Branch"
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
