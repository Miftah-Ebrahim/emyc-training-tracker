import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default function HomePage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background p-6">
      <Card className="w-full max-w-lg">
        <CardHeader>
          <div className="flex items-center justify-between gap-2">
            <CardTitle>EMYC Training Management &amp; Tracking System</CardTitle>
            <Badge variant="secondary">Phase 0</Badge>
          </div>
          <CardDescription>
            Multi-branch Training Operations &amp; Reporting Portal
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <p className="text-sm text-muted-foreground">
            Foundation setup is complete. Authentication and dashboard modules
            will be implemented in upcoming slices.
          </p>
          <div>
            <Link
              href="/login"
              className="inline-flex h-8 items-center justify-center rounded-lg bg-primary px-3 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/80"
            >
              Go to Login
            </Link>
          </div>
        </CardContent>
      </Card>
    </main>
  );
}
