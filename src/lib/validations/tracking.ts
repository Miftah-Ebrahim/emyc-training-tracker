import { z } from "zod";

const uuidSchema = z.string().uuid("Invalid identifier");

export const attendanceStatusSchema = z.enum([
  "present",
  "absent",
  "late",
  "excused",
]);

export const saveBulkAttendanceSchema = z.object({
  cohort_id: uuidSchema,
  session_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD date format"),
  records: z
    .array(
      z.object({
        enrollment_id: uuidSchema,
        status: attendanceStatusSchema,
        notes: z
          .string()
          .trim()
          .max(500, "Note cannot exceed 500 characters")
          .optional()
          .nullable(),
      })
    )
    .min(1, "At least one trainee attendance record is required"),
});

export const saveEnrollmentProgressSchema = z.object({
  enrollment_id: uuidSchema,
  modules: z
    .array(
      z.object({
        module_id: uuidSchema,
        is_completed: z.boolean(),
        practical_score: z
          .number({ message: "Practical score must be a number" })
          .finite()
          .min(0, "Practical score cannot be negative")
          .nullable(),
        theoretical_score: z
          .number({ message: "Theoretical score must be a number" })
          .finite()
          .min(0, "Theoretical score cannot be negative")
          .nullable(),
      })
    )
    .min(1, "At least one module progress entry is required"),
});

export const markEnrollmentCompletedSchema = z.object({
  enrollment_id: uuidSchema,
});

export type SaveBulkAttendanceInput = z.infer<typeof saveBulkAttendanceSchema>;
export type SaveEnrollmentProgressInput = z.infer<
  typeof saveEnrollmentProgressSchema
>;
export type MarkEnrollmentCompletedInput = z.infer<
  typeof markEnrollmentCompletedSchema
>;
