import type { EnrollmentStatus } from "@/types/database";

export interface ProgressBranchOption {
  id: string;
  code: string;
  name: string;
}

export interface ProgressModuleItem {
  id: string;
  sort_order: number;
  title: string;
  max_practical_score: number;
  max_theoretical_score: number;
}

export interface ProgressCohortOption {
  id: string;
  branch_id: string;
  branch_code: string;
  branch_name: string;
  course_id: string;
  course_title: string;
  name: string;
  modules: ProgressModuleItem[];
}

export interface ModuleProgressEntry {
  module_id: string;
  is_completed: boolean;
  completed_at: string | null;
  practical_score: number | null;
  theoretical_score: number | null;
}

export interface EnrollmentProgressRow {
  enrollment_id: string;
  trainee_id: string;
  trainee_code: string;
  full_name: string;
  status: EnrollmentStatus;
  completed_modules: number;
  total_modules: number;
  progress_percent: number;
  avg_practical_score: number | null;
  avg_theoretical_score: number | null;
  modules: Record<string, ModuleProgressEntry>;
}
