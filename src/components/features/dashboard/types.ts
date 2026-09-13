export interface DashboardBranchOption {
  id: string;
  code: string;
  name: string;
}

export interface PerformanceChartPoint {
  name: string;
  avgAttendance: number;
  avgProgress: number;
  enrollments: number;
}

export interface StatusDistributionPoint {
  status: string;
  count: number;
  percent: number;
}

export interface WatchlistItem {
  enrollment_id: string;
  trainee_id: string;
  trainee_name: string;
  trainee_code: string;
  branch_code: string;
  cohort_name: string;
  attendance_rate: number | null;
  total_sessions: number;
  progress_percent: number;
  low_attendance: boolean;
  zero_progress: boolean;
}
