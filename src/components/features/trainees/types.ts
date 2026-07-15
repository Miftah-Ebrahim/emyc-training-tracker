import type {
  AttendanceStatus,
  EnrollmentStatus,
  GenderType,
} from "@/types/database";
import type {
  FeedbackModuleOption,
  TrainerFeedbackItem,
} from "@/components/features/feedback/types";

export interface BranchOption {
  id: string;
  code: string;
  name: string;
}

export interface CohortOption {
  id: string;
  branch_id: string;
  name: string;
  start_date: string;
  end_date: string;
  course_title: string;
}

export interface EnrollmentSummaryItem {
  id: string;
  cohort_id: string;
  status: EnrollmentStatus;
  enrolled_at: string;
  completed_at: string | null;
  dropout_reason: string | null;
  cohort_name: string;
  start_date: string;
  end_date: string;
  course_title: string;
}

export interface TraineeDirectoryItem {
  id: string;
  trainee_code: string;
  branch_id: string;
  full_name: string;
  gender: GenderType;
  age: number;
  phone: string;
  email: string | null;
  photo_path: string | null;
  signedPhotoUrl: string | null;
  created_at: string;
  branch: BranchOption | null;
  latestEnrollment: {
    id: string;
    status: EnrollmentStatus;
    cohort_id: string;
    cohort_name: string;
    course_title: string;
    enrolled_at: string;
  } | null;
  enrolledCohortIds: string[];
}

export interface TraineeAttendanceHistoryItem {
  id: string;
  session_date: string;
  status: AttendanceStatus;
  notes: string | null;
  cohort_name: string;
  course_title: string;
}

export interface TraineeModuleBreakdownItem {
  module_id: string;
  sort_order: number;
  title: string;
  max_practical_score: number;
  max_theoretical_score: number;
  is_completed: boolean;
  practical_score: number | null;
  theoretical_score: number | null;
}

export interface TraineeEnrollmentProgress {
  enrollment_id: string;
  cohort_id: string;
  cohort_name: string;
  course_title: string;
  status: EnrollmentStatus;
  completed_modules: number;
  total_modules: number;
  progress_percent: number;
  modules: TraineeModuleBreakdownItem[];
}

export interface TraineeDetailData {
  id: string;
  trainee_code: string;
  branch_id: string;
  full_name: string;
  gender: GenderType;
  age: number;
  phone: string;
  email: string | null;
  photo_path: string | null;
  signedPhotoUrl: string | null;
  created_at: string;
  branch: BranchOption | null;
  enrollments: EnrollmentSummaryItem[];
  attendanceHistory: TraineeAttendanceHistoryItem[];
  enrollmentProgress: TraineeEnrollmentProgress[];
  trainerNotes: TrainerFeedbackItem[];
  modulesByEnrollment: Record<string, FeedbackModuleOption[]>;
}
