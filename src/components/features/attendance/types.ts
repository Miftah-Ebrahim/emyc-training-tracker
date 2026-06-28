import type { AttendanceStatus, EnrollmentStatus } from "@/types/database";

export interface AttendanceBranchOption {
  id: string;
  code: string;
  name: string;
}

export interface AttendanceCohortOption {
  id: string;
  branch_id: string;
  branch_code: string;
  branch_name: string;
  course_title: string;
  name: string;
  start_date: string;
  end_date: string;
}

export interface AttendanceRosterItem {
  enrollment_id: string;
  trainee_id: string;
  trainee_code: string;
  full_name: string;
  status: AttendanceStatus;
  notes: string;
  hasSavedRecord: boolean;
}

export interface RecentSessionSummary {
  session_date: string;
  present: number;
  absent: number;
  late: number;
  excused: number;
}

export interface AttendanceMatrixRow {
  enrollment_id: string;
  trainee_id: string;
  trainee_code: string;
  full_name: string;
  enrollment_status: EnrollmentStatus;
  attendance_rate: number;
  total_sessions: number;
  attended_sessions: number;
  records_by_date: Record<string, AttendanceStatus>;
}

export interface AttendanceHistoryMatrix {
  dates: string[];
  rows: AttendanceMatrixRow[];
}
