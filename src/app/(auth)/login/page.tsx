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

export default function LoginPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background p-6">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <div className="flex items-center justify-between gap-2">
            <CardTitle>EMYC Portal Sign In</CardTitle>
            <Badge variant="outline">Staff Only</Badge>
          </div>
          <CardDescription>
            Sign in with your Super Admin or Trainer credentials.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form className="flex flex-col gap-4" aria-label="Staff sign in">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                placeholder="trainer@emyc.org"
                required
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                name="password"
                type="password"
                autoComplete="current-password"
                placeholder="••••••••"
                required
              />
            </div>
            <Button type="submit" className="w-full" disabled>
              Sign In (Available in Slice 1)
            </Button>
          </form>
        </CardContent>
      </Card>
    </main>
  );
}
