"use client";

import { useState, useTransition } from "react";
import { AlertCircle, CheckCircle2, Loader2, ShieldCheck } from "lucide-react";
import { cn } from "cn";
import { submitPublicTraineeFeedbackAction } from "./actions";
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
import { Textarea } from "@/components/ui/textarea";

const RATING_LABELS: Record<number, string> = {
  1: "Poor",
  2: "Fair",
  3: "Good",
  4: "Very Good",
  5: "Excellent",
};

function RatingSelector({
  label,
  description,
  value,
  onChange,
}: {
  label: string;
  description: string;
  value: number;
  onChange: (val: number) => void;
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between gap-2">
        <div>
          <Label className="text-sm font-semibold">{label}</Label>
          <p className="text-xs text-muted-foreground">{description}</p>
        </div>
        {value >= 1 && value <= 5 ? (
          <span className="font-mono text-xs font-semibold text-foreground">
            {value}/5 · {RATING_LABELS[value]}
          </span>
        ) : null}
      </div>

      <div
        className="grid grid-cols-5 gap-2"
        role="radiogroup"
        aria-label={label}
      >
        {[1, 2, 3, 4, 5].map((num) => {
          const isSelected = value === num;
          return (
            <button
              key={num}
              type="button"
              role="radio"
              aria-checked={isSelected}
              onClick={() => onChange(num)}
              className={cn(
                "flex min-h-12 flex-col items-center justify-center rounded-md border px-1 py-1.5 text-center transition-colors",
                isSelected
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-input bg-background text-foreground hover:bg-muted"
              )}
            >
              <span className="text-base font-bold tabular-nums">{num}</span>
              <span
                className={cn(
                  "text-[10px] leading-tight",
                  isSelected
                    ? "text-primary-foreground/85"
                    : "text-muted-foreground"
                )}
              >
                {RATING_LABELS[num]}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function PublicFeedbackForm({
  token,
  cohortName,
  courseTitle,
  branchName,
}: {
  token: string;
  cohortName: string;
  courseTitle: string;
  branchName: string;
}) {
  const [isAnonymous, setIsAnonymous] = useState(true);
  const [traineeCode, setTraineeCode] = useState("");
  const [trainerRating, setTrainerRating] = useState<number>(0);
  const [venueRating, setVenueRating] = useState<number>(0);
  const [overallRating, setOverallRating] = useState<number>(0);
  const [comments, setComments] = useState("");
  const [challenges, setChallenges] = useState("");

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);

    if (
      trainerRating < 1 ||
      venueRating < 1 ||
      overallRating < 1
    ) {
      setErrorMsg("Please select a rating from 1 to 5 for all three categories.");
      return;
    }

    startTransition(async () => {
      const result = await submitPublicTraineeFeedbackAction({
        feedback_token: token,
        is_anonymous: isAnonymous,
        trainee_code_optional: isAnonymous ? null : traineeCode.trim(),
        trainer_rating: trainerRating,
        venue_rating: venueRating,
        overall_rating: overallRating,
        comments,
        challenges,
      });

      if (!result.ok) {
        setErrorMsg(result.error);
        return;
      }

      setSubmitted(true);
    });
  }

  if (submitted) {
    return (
      <Card className="rounded-lg border shadow-none">
        <CardContent className="space-y-4 p-6 text-center">
          <div className="mx-auto flex size-12 items-center justify-center rounded-full border bg-muted/40">
            <CheckCircle2 className="size-6 text-emerald-700" />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-xl font-semibold tracking-tight">
              Thank you! Your feedback has been recorded.
            </h1>
            <p className="text-sm text-muted-foreground">
              Your response helps EMYC improve training delivery for{" "}
              <span className="font-medium text-foreground">{courseTitle}</span>{" "}
              ({cohortName}).
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="rounded-lg border shadow-none">
      <CardHeader className="space-y-2 border-b pb-4">
        <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
          <ShieldCheck className="size-4 text-foreground" />
          <span>EMYC Training Feedback</span>
        </div>
        <CardTitle className="text-xl font-semibold tracking-tight">
          {courseTitle}
        </CardTitle>
        <CardDescription className="text-sm">
          {cohortName} · {branchName}
        </CardDescription>
      </CardHeader>

      <CardContent className="pt-5">
        <form onSubmit={handleSubmit} className="space-y-5">
          {errorMsg ? (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2.5 text-sm text-destructive"
            >
              <AlertCircle className="mt-0.5 size-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          ) : null}

          {/* Identity Toggle */}
          <div className="space-y-3 rounded-md border bg-muted/25 p-3.5">
            <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Submission Identity
            </Label>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setIsAnonymous(true)}
                aria-pressed={isAnonymous}
                className={cn(
                  "min-h-11 rounded-md border px-3 text-sm font-medium transition-colors",
                  isAnonymous
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-input bg-background text-foreground hover:bg-muted"
                )}
              >
                Submit Anonymously
              </button>
              <button
                type="button"
                onClick={() => setIsAnonymous(false)}
                aria-pressed={!isAnonymous}
                className={cn(
                  "min-h-11 rounded-md border px-3 text-sm font-medium transition-colors",
                  !isAnonymous
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-input bg-background text-foreground hover:bg-muted"
                )}
              >
                Include my Trainee ID
              </button>
            </div>

            {!isAnonymous ? (
              <div className="space-y-1.5 pt-1">
                <Label htmlFor="trainee-code-optional">
                  Unique Trainee ID (optional)
                </Label>
                <Input
                  id="trainee-code-optional"
                  value={traineeCode}
                  onChange={(e) => setTraineeCode(e.target.value.toUpperCase())}
                  placeholder="EMYC-AA-26-0001"
                  maxLength={40}
                  className="h-10 font-mono uppercase"
                />
              </div>
            ) : null}
          </div>

          <RatingSelector
            label="Trainer Delivery & Support"
            description="Clarity of instruction, responsiveness, and practical guidance."
            value={trainerRating}
            onChange={setTrainerRating}
          />

          <RatingSelector
            label="Training Venue & Comfort"
            description="Classroom environment, tools, seating, and equipment readiness."
            value={venueRating}
            onChange={setVenueRating}
          />

          <RatingSelector
            label="Overall Training Experience"
            description="Your overall satisfaction with the cohort so far."
            value={overallRating}
            onChange={setOverallRating}
          />

          <div className="space-y-1.5">
            <Label htmlFor="feedback-comments">
              Comments / Suggestions (optional)
            </Label>
            <Textarea
              id="feedback-comments"
              rows={3}
              value={comments}
              onChange={(e) => setComments(e.target.value)}
              placeholder="What worked well or what could be improved?"
              maxLength={2000}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="feedback-challenges">
              Challenges Faced (optional)
            </Label>
            <Textarea
              id="feedback-challenges"
              rows={3}
              value={challenges}
              onChange={(e) => setChallenges(e.target.value)}
              placeholder="Any difficulties with schedule, materials, or pace?"
              maxLength={2000}
            />
          </div>

          <Button
            type="submit"
            disabled={isPending}
            className="h-11 w-full gap-2 text-sm font-semibold"
          >
            {isPending ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                Submitting Feedback...
              </>
            ) : (
              "Submit Feedback"
            )}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
