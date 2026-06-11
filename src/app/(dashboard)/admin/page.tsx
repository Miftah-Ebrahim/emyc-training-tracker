import { Suspense } from "react";
import { connection } from "next/server";
import { requireSuperAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { AdminConsole } from "@/components/features/admin/admin-console";
import type {
  BranchRow,
  CohortWithRelations,
  CourseWithModules,
  ProfileWithBranch,
} from "@/components/features/admin/types";

async function AdminPageContent() {
  await connection();
  const profile = await requireSuperAdmin();
  const supabase = await createClient();

  const [branchesRes, coursesRes, cohortsRes, staffRes] = await Promise.all([
    supabase
      .from("branches")
      .select("*")
      .order("code", { ascending: true }),
    supabase
      .from("courses")
      .select("*, course_modules(*)")
      .order("code", { ascending: true }),
    supabase
      .from("cohorts")
      .select(
        "*, branch:branches(id, code, name), course:courses(id, code, title)"
      )
      .order("start_date", { ascending: false }),
    supabase
      .from("profiles")
      .select("*, branch:branches(id, code, name)")
      .order("full_name", { ascending: true }),
  ]);

  const branches: BranchRow[] = branchesRes.data ?? [];

  const courses: CourseWithModules[] = (coursesRes.data ?? []).map((c) => ({
    ...c,
    course_modules: [...(c.course_modules ?? [])].sort(
      (a, b) => a.sort_order - b.sort_order
    ),
  }));

  const cohorts: CohortWithRelations[] = (cohortsRes.data ?? []).map((c) => ({
    ...c,
    branch: Array.isArray(c.branch) ? (c.branch[0] ?? null) : (c.branch ?? null),
    course: Array.isArray(c.course) ? (c.course[0] ?? null) : (c.course ?? null),
  }));

  const staff: ProfileWithBranch[] = (staffRes.data ?? []).map((p) => ({
    ...p,
    branch: Array.isArray(p.branch) ? (p.branch[0] ?? null) : (p.branch ?? null),
  }));

  return (
    <AdminConsole
      branches={branches}
      courses={courses}
      cohorts={cohorts}
      staff={staff}
      currentUserId={profile.id}
    />
  );
}

export default function AdminPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl text-sm text-muted-foreground">
          Loading Super Admin console...
        </div>
      }
    >
      <AdminPageContent />
    </Suspense>
  );
}
