"use server";

import { createClient } from "@/lib/supabase/server";
import type { ActionResult } from "@/lib/types";
import { publicTraineeFeedbackSchema } from "@/lib/validations/feedback";

export async function submitPublicTraineeFeedbackAction(
  input: unknown
): Promise<ActionResult<{ id: string }>> {
  const parsed = publicTraineeFeedbackSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid feedback submission.",
    };
  }

  const supabase = await createClient();

  const { data, error } = await supabase.rpc(
    "submit_public_trainee_feedback",
    {
      p_feedback_token: parsed.data.feedback_token,
      p_is_anonymous: parsed.data.is_anonymous,
      p_trainee_code_optional: parsed.data.is_anonymous
        ? null
        : parsed.data.trainee_code_optional?.trim() || null,
      p_trainer_rating: parsed.data.trainer_rating,
      p_venue_rating: parsed.data.venue_rating,
      p_overall_rating: parsed.data.overall_rating,
      p_comments: parsed.data.comments?.trim() || null,
      p_challenges: parsed.data.challenges?.trim() || null,
    }
  );

  if (error || !data) {
    const msg = error?.message ?? "Could not submit feedback.";
    if (msg.toLowerCase().includes("invalid feedback link")) {
      return {
        ok: false,
        error: "This feedback link is invalid or no longer active.",
      };
    }
    if (msg.toLowerCase().includes("closed")) {
      return {
        ok: false,
        error: "Feedback submissions are currently closed for this cohort.",
      };
    }
    return { ok: false, error: msg };
  }

  return { ok: true, data: { id: data } };
}
