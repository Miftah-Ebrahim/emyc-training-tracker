import { Suspense } from "react";
import { connection } from "next/server";
import { z } from "zod";
import { AlertCircle, Lock } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { PublicFeedbackForm } from "./public-feedback-form";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

const uuidSchema = z.string().uuid();

async function PublicFeedbackContent({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  await connection();
  const { token } = await params;

  if (!uuidSchema.safeParse(token).success) {
    return (
      <Card className="rounded-lg border shadow-none">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <AlertCircle className="size-5 text-destructive" />
            Feedback link not found
          </CardTitle>
          <CardDescription>
            This feedback link is invalid or malformed. Ask your trainer for an
            updated cohort link or QR code.
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_cohort_feedback_info", {
    p_feedback_token: token,
  });

  const info = Array.isArray(data) ? (data[0] ?? null) : (data ?? null);

  if (error || !info) {
    return (
      <Card className="rounded-lg border shadow-none">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <AlertCircle className="size-5 text-destructive" />
            Feedback link not found
          </CardTitle>
          <CardDescription>
            This cohort feedback link is invalid or no longer active.
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  if (!info.is_feedback_open) {
    return (
      <Card className="rounded-lg border shadow-none">
        <CardHeader className="border-b pb-4">
          <CardTitle className="text-lg">{info.course_title}</CardTitle>
          <CardDescription>
            {info.cohort_name} · {info.branch_name}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex items-start gap-3 pt-5 text-sm text-muted-foreground">
          <Lock className="mt-0.5 size-4 shrink-0 text-foreground" />
          <p>
            Feedback submissions are currently closed for this cohort. Contact
            your trainer or center coordinator if you believe this is an error.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <PublicFeedbackForm
      token={token}
      cohortName={info.cohort_name}
      courseTitle={info.course_title}
      branchName={info.branch_name}
    />
  );
}

export default function PublicFeedbackPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  return (
    <main className="min-h-screen bg-muted/20 px-4 py-8 sm:px-6">
      <div className="mx-auto w-full max-w-xl">
        <Suspense
          fallback={
            <Card className="rounded-lg border shadow-none">
              <CardContent className="py-10 text-center text-sm text-muted-foreground">
                Loading feedback form...
              </CardContent>
            </Card>
          }
        >
          <PublicFeedbackContent params={params} />
        </Suspense>
      </div>
    </main>
  );
}
