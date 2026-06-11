import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  BookCheck,
  BookOpen,
  Building2,
  ClipboardCheck,
  Layers,
  MessageSquare,
  Shield,
  Users,
} from "lucide-react";
import { requireAuth } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

async function OverviewContent() {
  await connection();
  const profile = await requireAuth();
  const supabase = await createClient();

  const [branchesRes, coursesRes, cohortsRes, enrollmentsRes] =
    await Promise.all([
      supabase
        .from("branches")
        .select("id", { count: "exact", head: true })
        .eq("is_active", true),
      supabase
        .from("courses")
        .select("id", { count: "exact", head: true })
        .eq("is_active", true),
      supabase
        .from("cohorts")
        .select("id", { count: "exact", head: true })
        .eq("is_active", true),
      supabase
        .from("enrollments")
        .select("id", { count: "exact", head: true })
        .eq("status", "active"),
    ]);

  const stats = [
    {
      label: "Active Branches",
      value: branchesRes.count ?? 0,
      icon: Building2,
      note:
        profile.role === "super_admin"
          ? "Across all EMYC centers"
          : "Your assigned branch",
    },
    {
      label: "Active Courses",
      value: coursesRes.count ?? 0,
      icon: BookOpen,
      note: "Available training tracks",
    },
    {
      label: "Active Cohorts",
      value: cohortsRes.count ?? 0,
      icon: Layers,
      note: "Ongoing or scheduled batches",
    },
    {
      label: "Enrolled Trainees",
      value: enrollmentsRes.count ?? 0,
      icon: Users,
      note: "Active cohort enrollments",
    },
  ];

  const quickLinks = [
    {
      title: "Trainee Directory",
      description: "Register trainees, upload photos, and manage enrollments.",
      href: "/trainees",
      icon: Users,
    },
    {
      title: "Daily Attendance",
      description: "Record fast mobile-first cohort attendance sessions.",
      href: "/attendance",
      icon: ClipboardCheck,
    },
    {
      title: "Module Progress",
      description: "Track module completion and practical/theoretical scores.",
      href: "/progress",
      icon: BookCheck,
    },
    {
      title: "Feedback",
      description: "Log trainer observations and review trainee cohort ratings.",
      href: "/feedback",
      icon: MessageSquare,
    },
    {
      title: "Reports & Exports",
      description: "Filter cohort performance and export CSV or PDF reports.",
      href: "/reports",
      icon: BarChart3,
    },
    ...(profile.role === "super_admin"
      ? [
          {
            title: "Super Admin Console",
            description:
              "Manage branches, courses, modules, cohorts, and trainer accounts.",
            href: "/admin",
            icon: Shield,
          },
        ]
      : []),
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-col gap-2 border-b pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Welcome back, {profile.full_name}
          </h1>
          <p className="text-sm text-muted-foreground">
            {profile.role === "super_admin"
              ? "Headquarters Super Admin view across all EMYC branches."
              : profile.branch
                ? `Branch Operations — ${profile.branch.name} (${profile.branch.code})`
                : "Trainer Workspace (No branch assigned yet)"}
          </p>
        </div>
        <Badge
          variant={profile.role === "super_admin" ? "default" : "secondary"}
          className="w-fit"
        >
          {profile.role === "super_admin" ? "Super Admin" : "Trainer"}
        </Badge>
      </div>

      <section aria-label="Key metrics">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {stats.map((stat) => {
            const Icon = stat.icon;
            return (
              <Card key={stat.label} className="rounded-lg border shadow-none">
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardDescription className="text-xs font-medium uppercase tracking-wider">
                    {stat.label}
                  </CardDescription>
                  <Icon className="size-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <p className="text-3xl font-semibold tracking-tight tabular-nums">
                    {stat.value}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {stat.note}
                  </p>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </section>

      <section aria-label="Quick navigation" className="space-y-3">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
          Quick Links
        </h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {quickLinks.map((item) => {
            const Icon = item.icon;
            return (
              <Link key={item.href} href={item.href} className="group block">
                <Card className="h-full rounded-lg border shadow-none transition-colors group-hover:border-foreground/40">
                  <CardHeader className="pb-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Icon className="size-4 text-foreground" />
                        <CardTitle className="text-base font-medium">
                          {item.title}
                        </CardTitle>
                      </div>
                      <ArrowRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
                    </div>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm text-muted-foreground">
                      {item.description}
                    </p>
                  </CardContent>
                </Card>
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}

export default function DashboardOverviewPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl text-sm text-muted-foreground">
          Loading overview...
        </div>
      }
    >
      <OverviewContent />
    </Suspense>
  );
}
