import { z } from "zod";

const uuidSchema = z.string().uuid("Invalid identifier");

// ---------------------------------------------------------------------------
// Branches
// ---------------------------------------------------------------------------
export const branchFormSchema = z.object({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(
      /^[A-Z0-9]{2,6}$/,
      "Branch code must be 2–6 uppercase letters or numbers"
    ),
  name: z
    .string()
    .trim()
    .min(2, "Branch name must be at least 2 characters")
    .max(120, "Branch name is too long"),
  city: z.string().trim().max(100, "City is too long").optional(),
  address: z.string().trim().max(250, "Address is too long").optional(),
  is_active: z.boolean(),
});

export const updateBranchSchema = branchFormSchema.extend({
  id: uuidSchema,
});

export const toggleActiveSchema = z.object({
  id: uuidSchema,
  is_active: z.boolean(),
});

export type BranchFormInput = z.infer<typeof branchFormSchema>;
export type UpdateBranchInput = z.infer<typeof updateBranchSchema>;

// ---------------------------------------------------------------------------
// Courses & Modules
// ---------------------------------------------------------------------------
export const courseFormSchema = z.object({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(
      /^[A-Z0-9]{2,10}$/,
      "Course code must be 2–10 uppercase letters or numbers"
    ),
  title: z
    .string()
    .trim()
    .min(2, "Course title must be at least 2 characters")
    .max(150, "Course title is too long"),
  description: z
    .string()
    .trim()
    .max(1000, "Description is too long")
    .optional(),
  is_active: z.boolean(),
});

export const updateCourseSchema = courseFormSchema.extend({
  id: uuidSchema,
});

export const moduleFormSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, "Module title must be at least 2 characters")
    .max(150, "Module title is too long"),
  description: z
    .string()
    .trim()
    .max(1000, "Description is too long")
    .optional(),
  max_practical_score: z
    .number({ message: "Enter a valid practical score" })
    .finite()
    .positive("Practical max score must be greater than 0")
    .max(999.99, "Maximum allowed score is 999.99"),
  max_theoretical_score: z
    .number({ message: "Enter a valid theoretical score" })
    .finite()
    .positive("Theoretical max score must be greater than 0")
    .max(999.99, "Maximum allowed score is 999.99"),
});

export const createModuleSchema = moduleFormSchema.extend({
  course_id: uuidSchema,
});

export const updateModuleSchema = moduleFormSchema.extend({
  id: uuidSchema,
});

export const deleteModuleSchema = z.object({
  id: uuidSchema,
});

export const moveModuleSchema = z.object({
  id: uuidSchema,
  direction: z.enum(["up", "down"]),
});

export type CourseFormInput = z.infer<typeof courseFormSchema>;
export type UpdateCourseInput = z.infer<typeof updateCourseSchema>;
export type ModuleFormInput = z.infer<typeof moduleFormSchema>;

// ---------------------------------------------------------------------------
// Cohorts
// ---------------------------------------------------------------------------
const dateStringSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD date format");

const cohortBaseSchema = z.object({
  branch_id: uuidSchema.describe("Branch"),
  course_id: uuidSchema.describe("Course"),
  name: z
    .string()
    .trim()
    .min(2, "Cohort name must be at least 2 characters")
    .max(150, "Cohort name is too long"),
  start_date: dateStringSchema,
  end_date: dateStringSchema,
  is_feedback_open: z.boolean(),
  is_active: z.boolean(),
});

export const cohortFormSchema = cohortBaseSchema.refine(
  (data) => data.end_date >= data.start_date,
  {
    message: "End date must be on or after the start date",
    path: ["end_date"],
  }
);

export const updateCohortSchema = cohortBaseSchema
  .extend({
    id: uuidSchema,
  })
  .refine((data) => data.end_date >= data.start_date, {
    message: "End date must be on or after the start date",
    path: ["end_date"],
  });

export const toggleCohortFlagSchema = z.object({
  id: uuidSchema,
  value: z.boolean(),
});

export type CohortFormInput = z.infer<typeof cohortFormSchema>;
export type UpdateCohortInput = z.infer<typeof updateCohortSchema>;

// ---------------------------------------------------------------------------
// Staff & Trainers
// ---------------------------------------------------------------------------
export const createStaffSchema = z
  .object({
    full_name: z
      .string()
      .trim()
      .min(2, "Full name must be at least 2 characters")
      .max(120, "Full name is too long"),
    email: z
      .string()
      .trim()
      .toLowerCase()
      .email("Enter a valid email address"),
    password: z
      .string()
      .min(8, "Temporary password must be at least 8 characters")
      .max(128, "Password is too long"),
    phone: z.string().trim().max(30, "Phone number is too long").optional(),
    role: z.enum(["trainer", "super_admin"]),
    branch_id: z.string().optional().nullable(),
  })
  .superRefine((data, ctx) => {
    if (data.role === "trainer") {
      if (!data.branch_id || !z.string().uuid().safeParse(data.branch_id).success) {
        ctx.addIssue({
          code: "custom",
          message: "Assigned branch is required for Trainers",
          path: ["branch_id"],
        });
      }
    }
  });

export const updateStaffSchema = z
  .object({
    id: uuidSchema,
    full_name: z
      .string()
      .trim()
      .min(2, "Full name must be at least 2 characters")
      .max(120, "Full name is too long"),
    phone: z.string().trim().max(30, "Phone number is too long").optional(),
    role: z.enum(["trainer", "super_admin"]),
    branch_id: z.string().optional().nullable(),
    is_active: z.boolean(),
  })
  .superRefine((data, ctx) => {
    if (data.role === "trainer") {
      if (!data.branch_id || !z.string().uuid().safeParse(data.branch_id).success) {
        ctx.addIssue({
          code: "custom",
          message: "Assigned branch is required for Trainers",
          path: ["branch_id"],
        });
      }
    }
  });

export type CreateStaffInput = z.infer<typeof createStaffSchema>;
export type UpdateStaffInput = z.infer<typeof updateStaffSchema>;
