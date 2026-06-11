import type { Tables } from "@/types/database";

export type BranchRow = Tables<"branches">;

export type CourseModuleRow = Tables<"course_modules">;

export type CourseWithModules = Tables<"courses"> & {
  course_modules: CourseModuleRow[];
};

export type CohortWithRelations = Tables<"cohorts"> & {
  branch: Pick<Tables<"branches">, "id" | "code" | "name"> | null;
  course: Pick<Tables<"courses">, "id" | "code" | "title"> | null;
};

export type ProfileWithBranch = Tables<"profiles"> & {
  branch: Pick<Tables<"branches">, "id" | "code" | "name"> | null;
};
