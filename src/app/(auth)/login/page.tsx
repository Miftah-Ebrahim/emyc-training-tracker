"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  AlertCircle,
  Eye,
  EyeOff,
  Loader2,
  ShieldCheck,
} from "lucide-react";
import { signInAction } from "./actions";
import { loginSchema, type LoginInput } from "@/lib/validations/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const OPERATIONAL_PILLARS = [
  {
    index: "01",
    title: "Branch-Isolated Access",
    detail: "Role-scoped workspace for HQ Super Admins and branch Trainers.",
  },
  {
    index: "02",
    title: "Daily Roll Call & Modules",
    detail: "Gregorian calendar attendance and Practical / Theoretical scoring.",
  },
  {
    index: "03",
    title: "Auditable Reporting",
    detail: "Cohort analytics, Excel-ready CSV exports, and completion certificates.",
  },
] as const;

export default function LoginPage() {
  const [serverError, setServerError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  });

  async function onSubmit(values: LoginInput) {
    setServerError(null);
    const result = await signInAction(values);
    if (result && !result.ok) {
      setServerError(result.error);
    }
  }

  return (
    <main className="min-h-dvh grid lg:grid-cols-12 bg-background">
      {/* Left Architectural Brand Panel */}
      <aside className="hidden lg:flex lg:col-span-5 xl:col-span-5 flex-col justify-between bg-[#09090b] text-zinc-100 p-10 xl:p-14 border-r border-zinc-800 relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            backgroundImage:
              "linear-gradient(to right, rgba(255, 255, 255, 0.04) 1px, transparent 1px), linear-gradient(to bottom, rgba(255, 255, 255, 0.04) 1px, transparent 1px)",
            backgroundSize: "36px 36px",
          }}
        />

        {/* Top Lockup */}
        <div className="relative z-10 flex items-center gap-3">
          <div className="flex size-8 shrink-0 items-center justify-center rounded-md border border-zinc-700 bg-zinc-900">
            <ShieldCheck className="size-4 text-white" />
          </div>
          <div className="leading-tight">
            <p className="font-semibold tracking-tight text-sm text-white">
              EMYC
            </p>
            <p className="text-xs text-zinc-400">Training Operations Portal</p>
          </div>
        </div>

        {/* Center Institutional Summary */}
        <div className="relative z-10 my-auto space-y-8 py-10">
          <div className="space-y-3">
            <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-zinc-400">
              Institutional Operations
            </p>
            <h2 className="text-3xl font-semibold leading-[1.15] tracking-tight text-white xl:text-4xl">
              Multi-branch training governance &amp; field tracking.
            </h2>
            <p className="max-w-md text-sm leading-relaxed text-zinc-400">
              Centralized trainee registration, daily cohort attendance,
              module scoring, and performance reporting across EMYC centers.
            </p>
          </div>

          <div className="space-y-4 border-t border-zinc-800 pt-6">
            {OPERATIONAL_PILLARS.map((item) => (
              <div key={item.index} className="flex items-start gap-4">
                <span className="pt-0.5 font-mono text-xs font-medium text-zinc-500">
                  {item.index}
                </span>
                <div className="space-y-0.5">
                  <p className="text-sm font-medium text-zinc-100">
                    {item.title}
                  </p>
                  <p className="text-xs leading-relaxed text-zinc-400">
                    {item.detail}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Bottom Metadata Footer */}
        <div className="relative z-10 flex items-center justify-between border-t border-zinc-800 pt-6 text-xs text-zinc-500">
          <span>Authorized Staff Access Only</span>
          <span className="font-mono">EMYC · V1</span>
        </div>
      </aside>

      {/* Right Sign-In Form Column */}
      <section className="lg:col-span-7 flex flex-col justify-between bg-background p-6 sm:p-10 lg:p-14">
        {/* Mobile Header Lockup */}
        <div className="flex items-center gap-3 lg:hidden">
          <div className="flex size-8 shrink-0 items-center justify-center rounded-md border border-border bg-muted/40">
            <ShieldCheck className="size-4 text-foreground" />
          </div>
          <div className="leading-tight">
            <p className="text-sm font-semibold tracking-tight text-foreground">
              EMYC
            </p>
            <p className="text-xs text-muted-foreground">
              Training Operations Portal
            </p>
          </div>
        </div>

        {/* Centered Flat Form Container */}
        <div className="mx-auto my-auto w-full max-w-[380px] space-y-6 py-8">
          <header className="space-y-2 border-b pb-5">
            <p className="font-mono text-[11px] font-medium uppercase tracking-[0.2em] text-muted-foreground">
              Staff Authentication
            </p>
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">
              Sign in to EMYC
            </h1>
            <p className="text-sm text-muted-foreground">
              Enter your Super Admin or Trainer credentials to continue.
            </p>
          </header>

          <form
            onSubmit={handleSubmit(onSubmit)}
            className="space-y-5"
            noValidate
          >
            {serverError ? (
              <div
                role="alert"
                aria-live="polite"
                className="flex items-start gap-2.5 rounded-md border border-destructive/40 bg-destructive/10 px-3.5 py-3 text-sm text-destructive"
              >
                <AlertCircle className="mt-0.5 size-4 shrink-0" />
                <span>{serverError}</span>
              </div>
            ) : null}

            <div className="space-y-1.5">
              <Label htmlFor="email" className="text-xs font-semibold uppercase tracking-wider text-foreground">
                Email Address
              </Label>
              <Input
                id="email"
                type="email"
                autoComplete="username"
                spellCheck={false}
                autoCorrect="off"
                autoCapitalize="none"
                enterKeyHint="next"
                required
                placeholder="staff@emyc.org"
                className="h-11 rounded-md text-base sm:text-sm"
                aria-invalid={Boolean(errors.email)}
                aria-describedby={errors.email ? "email-error" : undefined}
                {...register("email")}
              />
              {errors.email ? (
                <p id="email-error" className="text-xs text-destructive">
                  {errors.email.message}
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="password" className="text-xs font-semibold uppercase tracking-wider text-foreground">
                Password
              </Label>
              <div className="relative">
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  enterKeyHint="done"
                  required
                  placeholder="••••••••"
                  className="h-11 rounded-md pr-11 text-base sm:text-sm"
                  aria-invalid={Boolean(errors.password)}
                  aria-describedby={
                    errors.password ? "password-error" : undefined
                  }
                  {...register("password")}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-pressed={showPassword}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute top-1/2 right-1.5 flex size-9 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
                >
                  {showPassword ? (
                    <EyeOff className="size-4" />
                  ) : (
                    <Eye className="size-4" />
                  )}
                </button>
              </div>
              {errors.password ? (
                <p id="password-error" className="text-xs text-destructive">
                  {errors.password.message}
                </p>
              ) : null}
            </div>

            <Button
              type="submit"
              className="h-11 w-full rounded-md text-sm font-medium"
              disabled={isSubmitting}
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  Signing in...
                </>
              ) : (
                "Sign In"
              )}
            </Button>
          </form>

          <p className="border-t pt-5 text-xs leading-relaxed text-muted-foreground">
            Account provisioning and credential resets are managed centrally by
            your HQ Super Admin.
          </p>
        </div>

        {/* Desktop Subtle Right Footer */}
        <div className="hidden lg:flex items-center justify-between border-t pt-5 text-xs text-muted-foreground">
          <span>EMYC Training Management &amp; Tracking System</span>
          <span className="font-mono">GC</span>
        </div>
      </section>
    </main>
  );
}
