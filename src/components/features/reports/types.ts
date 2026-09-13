export interface ReportBranchOption {
  id: string;
  code: string;
  name: string;
}

export interface ReportCourseOption {
  id: string;
  code: string;
  title: string;
}

export interface ReportCohortOption {
  id: string;
  branch_id: string;
  course_id: string;
  branch_code: string;
  course_title: string;
  name: string;
}
