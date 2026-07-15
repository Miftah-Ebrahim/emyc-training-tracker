import { z } from "zod";

const uuidSchema = z.string().uuid("Invalid identifier");

export const createTrainerFeedbackSchema = z.object({
  enrollment_id: z.string().uuid("Select a trainee enrollment"),
  module_id: z
    .union([z.literal(""), uuidSchema])
    .optional()
    .nullable(),
  period_label: z
    .string()
    .trim()
    .min(2, "Period label must be at least 2 characters")
    .max(100, "Period label is too long"),
  strengths: z
    .string()
    .trim()
    .min(3, "Strengths must be at least 3 characters")
    .max(2000, "Strengths text is too long"),
  areas_for_improvement: z
    .string()
    .trim()
    .min(3, "Areas for improvement must be at least 3 characters")
    .max(2000, "Areas for improvement text is too long"),
  conduct_notes: z
    .string()
    .trim()
    .max(2000, "Conduct notes cannot exceed 2000 characters")
    .optional()
    .nullable(),
});

export const deleteTrainerFeedbackSchema = z.object({
  id: uuidSchema,
});

export const deleteTraineeFeedbackSchema = z.object({
  id: uuidSchema,
});

const ratingSchema = z
  .number({ message: "Select a rating from 1 to 5" })
  .int("Rating must be a whole number")
  .min(1, "Rating must be between 1 and 5")
  .max(5, "Rating must be between 1 and 5");

export const publicTraineeFeedbackSchema = z.object({
  feedback_token: z.string().uuid("Invalid feedback link token"),
  is_anonymous: z.boolean(),
  trainee_code_optional: z
    .string()
    .trim()
    .max(40, "Trainee ID is too long")
    .optional()
    .nullable(),
  trainer_rating: ratingSchema,
  venue_rating: ratingSchema,
  overall_rating: ratingSchema,
  comments: z
    .string()
    .trim()
    .max(2000, "Comments cannot exceed 2000 characters")
    .optional()
    .nullable(),
  challenges: z
    .string()
    .trim()
    .max(2000, "Challenges cannot exceed 2000 characters")
    .optional()
    .nullable(),
});

export type CreateTrainerFeedbackInput = z.infer<
  typeof createTrainerFeedbackSchema
>;
export type PublicTraineeFeedbackInput = z.infer<
  typeof publicTraineeFeedbackSchema
>;
