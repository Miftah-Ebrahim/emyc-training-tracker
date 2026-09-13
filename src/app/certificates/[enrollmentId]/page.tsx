import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import QRCode from "qrcode";
import { ArrowLeft, Award } from "lucide-react";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import {
  CertificateView,
  type CertificateData,
} from "@/components/features/certificates/certificate-view";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

const uuidSchema = z.string().uuid();

function unwrapSingle<T>(value: T | T[] | null | undefined): T | null {
  if (!value) return null;
  return Array.isArray(value) ? (value[0] ?? null) : value;
}

function roundOneDecimal(values: number[]): number | null {
  if (values.length === 0) return null;
  return Math.round((values.reduce((a, b) => a + b, 0) / values.length) * 10) / 10;
}

async function CertificatePageContent({
  params,
}: {
  params: Promise<{ enrollmentId: string }>;
}) {
  await connection();
  const profile = await requireAuth();
  const { enrollmentId } = await params;

  if (!uuidSchema.safeParse(enrollmentId).success) {
    notFound();
  }

  const supabase = await createClient();

  const { data: enrollment, error } = await supabase
    .from("enrollments")
    .select(
      "id, branch_id, status, enrolled_at, completed_at, trainee:trainees(id, full_name, trainee_code), branch:branches(id, name, code, city), cohort:cohorts(id, name, start_date, end_date, course:courses(id, title, code, course_modules(id)))"
    )
    .eq("id", enrollmentId)
    .maybeSingle();

  if (error || !enrollment) {
    notFound();
  }

  if (
    profile.role === "trainer" &&
    (!profile.branch_id || enrollment.branch_id !== profile.branch_id)
  ) {
    notFound();
  }

  const trainee = unwrapSingle(enrollment.trainee);
  const branch = unwrapSingle(enrollment.branch);
  const cohort = unwrapSingle(enrollment.cohort);
  const course = cohort ? unwrapSingle(cohort.course) : null;

  if (!trainee || !branch || !cohort || !course) {
    notFound();
  }

  if (enrollment.status !== "completed") {
    return (
      <main className="flex min-h-screen items-center justify-center bg-muted/20 p-6">
        <Card className="w-full max-w-md rounded-lg border shadow-none">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Award className="size-5 text-muted-foreground" />
              Certificate Not Yet Available
            </CardTitle>
            <CardDescription>
              {trainee.full_name} ({trainee.trainee_code}) — {course.title}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Certificates are issued automatically once an enrollment status is
              marked as <strong>Completed</strong>. Current status:{" "}
              <span className="font-medium capitalize text-foreground">
                {enrollment.status.replace("_", " ")}
              </span>
              .
            </p>
            <Link
              href={`/trainees/${trainee.id}`}
              className="inline-flex h-9 items-center gap-1.5 rounded-md border bg-background px-3 text-sm font-medium transition-colors hover:bg-muted"
            >
              <ArrowLeft className="size-4" />
              Back to Trainee Profile
            </Link>
          </CardContent>
        </Card>
      </main>
    );
  }

  const { data: progressRows } = await supabase
    .from("module_progress")
    .select("is_completed, practical_score, theoretical_score")
    .eq("enrollment_id", enrollment.id);

  const totalModules = (course.course_modules ?? []).length;
  const completedModules = (progressRows ?? []).filter(
    (p) => p.is_completed
  ).length;
  const practicalScores = (progressRows ?? [])
    .map((p) => p.practical_score)
    .filter((v): v is number => v !== null)
    .map(Number);
  const theoreticalScores = (progressRows ?? [])
    .map((p) => p.theoretical_score)
    .filter((v): v is number => v !== null)
    .map(Number);

  const completedAt =
    enrollment.completed_at ?? new Date().toISOString().slice(0, 10);

  const cohortToken =
    cohort.name
      .replace(/[^A-Za-z0-9]/g, "")
      .slice(0, 6)
      .toUpperCase() || enrollment.id.slice(0, 6).toUpperCase();
  const serial = `CERT-${trainee.trainee_code}-${cohortToken}-${enrollment.id
    .slice(0, 4)
    .toUpperCase()}`;

  const qrPayload = `EMYC | ${trainee.trainee_code} | ${trainee.full_name} | ${course.title} | ${completedAt}`;
  const qrDataUrl = await QRCode.toDataURL(qrPayload, {
    width: 256,
    margin: 1,
    color: { dark: "#0f172a", light: "#ffffff" },
  });

  const certData: CertificateData = {
    enrollmentId: enrollment.id,
    traineeId: trainee.id,
    traineeName: trainee.full_name,
    traineeCode: trainee.trainee_code,
    courseTitle: course.title,
    courseCode: course.code,
    cohortName: cohort.name,
    branchName: branch.name,
    branchCode: branch.code,
    branchCity: branch.city,
    startDate: cohort.start_date,
    endDate: cohort.end_date,
    completedAt,
    completedModules,
    totalModules,
    avgPracticalScore: roundOneDecimal(practicalScores),
    avgTheoreticalScore: roundOneDecimal(theoreticalScores),
    serial,
    qrDataUrl,
  };

  return <CertificateView data={certData} />;
}

export default function CertificatePage({
  params,
}: {
  params: Promise<{ enrollmentId: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center text-sm text-muted-foreground">
          Generating certificate...
        </div>
      }
    >
      <CertificatePageContent params={params} />
    </Suspense>
  );
}
