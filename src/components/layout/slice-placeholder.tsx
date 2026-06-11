import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireAuth } from "@/lib/auth";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

async function VerifiedPlaceholder({
  title,
  description,
  sliceLabel,
}: {
  title: string;
  description: string;
  sliceLabel: string;
}) {
  await connection();
  await requireAuth();

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex items-center justify-between border-b pb-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
          <p className="text-sm text-muted-foreground">{description}</p>
        </div>
        <Badge variant="outline">{sliceLabel}</Badge>
      </div>

      <Card className="rounded-lg border shadow-none">
        <CardHeader>
          <CardTitle className="text-base">Coming in next slice</CardTitle>
          <CardDescription>
            This workspace route is wired into the authenticated shell and ready
            for implementation.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Link
            href="/"
            className="inline-flex h-9 items-center gap-2 rounded-md border px-3 text-sm font-medium transition-colors hover:bg-muted"
          >
            <ArrowLeft className="size-4" />
            Back to Overview
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}

export function SlicePlaceholder(props: {
  title: string;
  description: string;
  sliceLabel: string;
}) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-3xl text-sm text-muted-foreground">
          Loading {props.title.toLowerCase()}...
        </div>
      }
    >
      <VerifiedPlaceholder {...props} />
    </Suspense>
  );
}
