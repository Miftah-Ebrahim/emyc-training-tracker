import { z } from "zod";

const uuidSchema = z.string().uuid("Invalid identifier");

export const ALLOWED_PHOTO_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export const MAX_PHOTO_SIZE_BYTES = 2 * 1024 * 1024; // 2MB

export const createTraineeSchema = z.object({
  full_name: z
    .string()
    .trim()
    .min(2, "Full name must be at least 2 characters")
    .max(120, "Full name is too long"),
  gender: z.enum(["male", "female", "other"], {
    message: "Select a gender",
  }),
  age: z
    .number({ message: "Enter a valid age" })
    .int("Age must be a whole number")
    .min(10, "Age must be between 10 and 100")
    .max(100, "Age must be between 10 and 100"),
  phone: z
    .string()
    .trim()
    .min(7, "Phone number must be at least 7 characters")
    .max(30, "Phone number is too long"),
  email: z
    .union([
      z.literal(""),
      z.string().trim().email("Enter a valid email address"),
    ])
    .optional()
    .nullable(),
  branch_id: z
    .union([z.literal(""), uuidSchema])
    .optional()
    .nullable(),
  initial_cohort_id: z
    .union([z.literal(""), uuidSchema])
    .optional()
    .nullable(),
});

export const updateTraineeSchema = z.object({
  id: uuidSchema,
  full_name: z
    .string()
    .trim()
    .min(2, "Full name must be at least 2 characters")
    .max(120, "Full name is too long"),
  gender: z.enum(["male", "female", "other"], {
    message: "Select a gender",
  }),
  age: z
    .number({ message: "Enter a valid age" })
    .int("Age must be a whole number")
    .min(10, "Age must be between 10 and 100")
    .max(100, "Age must be between 10 and 100"),
  phone: z
    .string()
    .trim()
    .min(7, "Phone number must be at least 7 characters")
    .max(30, "Phone number is too long"),
  email: z
    .union([
      z.literal(""),
      z.string().trim().email("Enter a valid email address"),
    ])
    .optional()
    .nullable(),
});

export const updateTraineePhotoPathSchema = z.object({
  trainee_id: uuidSchema,
  photo_path: z
    .string()
    .trim()
    .regex(
      /^[0-9a-f-]{36}\/[0-9a-f-]{36}\.(jpg|png|webp)$/i,
      "Invalid photo storage path"
    ),
});

export const enrollTraineeSchema = z.object({
  trainee_id: uuidSchema,
  cohort_id: z.string().uuid("Select a cohort"),
});

export const updateEnrollmentStatusSchema = z
  .object({
    enrollment_id: uuidSchema,
    status: z.enum(["active", "completed", "dropped_out"]),
    dropout_reason: z
      .string()
      .trim()
      .max(500, "Dropout reason is too long")
      .optional()
      .nullable(),
  })
  .superRefine((data, ctx) => {
    if (
      data.status === "dropped_out" &&
      (!data.dropout_reason || data.dropout_reason.trim().length < 2)
    ) {
      ctx.addIssue({
        code: "custom",
        message: "Please provide a reason when marking as Dropped Out",
        path: ["dropout_reason"],
      });
    }
  });

export type CreateTraineeInput = z.infer<typeof createTraineeSchema>;
export type UpdateTraineeInput = z.infer<typeof updateTraineeSchema>;
export type EnrollTraineeInput = z.infer<typeof enrollTraineeSchema>;
export type UpdateEnrollmentStatusInput = z.infer<
  typeof updateEnrollmentStatusSchema
>;
