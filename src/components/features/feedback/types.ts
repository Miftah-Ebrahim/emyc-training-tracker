import type { EnrollmentStatus } from "@/types/database";

export interface FeedbackBranchOption {
  id: string;
  code: string;
  name: string;
}

export interface FeedbackModuleOption {
  id: string;
  sort_order: number;
  title: string;
}

export interface FeedbackCohortOption {
  id: string;
  branch_id: string;
  branch_code: string;
  branch_name: string;
  course_title: string;
  name: string;
  start_date: string;
  end_date: string;
  feedback_token: string;
  is_feedback_open: boolean;
  is_active: boolean;
  modules: FeedbackModuleOption[];
}

export interface FeedbackEnrollmentOption {
  enrollment_id: string;
  trainee_id: string;
  trainee_name: string;
  trainee_code: string;
  course_title: string;
  cohort_name: string;
  status: EnrollmentStatus;
}

export interface TrainerFeedbackItem {
  id: string;
  enrollment_id: string;
  trainee_id: string;
  trainee_name: string;
  trainee_code: string;
  cohort_name: string;
  course_title: string;
  module_id: string | null;
  module_label: string | null;
  period_label: string;
  strengths: string;
  areas_for_improvement: string;
  conduct_notes: string | null;
  trainer_name: string | null;
  created_at: string;
}

export interface TraineeFeedbackItem {
  id: string;
  cohort_id: string;
  is_anonymous: boolean;
  trainee_code_optional: string | null;
  trainer_rating: number;
  venue_rating: number;
  overall_rating: number;
  comments: string | null;
  challenges: string | null;
  submitted_at: string;
}
