export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type UserRole = "super_admin" | "trainer";
export type GenderType = "male" | "female" | "other";
export type EnrollmentStatus = "active" | "completed" | "dropped_out";
export type AttendanceStatus = "present" | "absent" | "late" | "excused";

export interface Database {
  public: {
    Tables: {
      branches: {
        Row: {
          id: string;
          code: string;
          name: string;
          city: string | null;
          address: string | null;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          code: string;
          name: string;
          city?: string | null;
          address?: string | null;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          code?: string;
          name?: string;
          city?: string | null;
          address?: string | null;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      profiles: {
        Row: {
          id: string;
          full_name: string;
          email: string;
          phone: string | null;
          role: UserRole;
          branch_id: string | null;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          full_name: string;
          email: string;
          phone?: string | null;
          role?: UserRole;
          branch_id?: string | null;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          full_name?: string;
          email?: string;
          phone?: string | null;
          role?: UserRole;
          branch_id?: string | null;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "profiles_branch_id_fkey";
            columns: ["branch_id"];
            isOneToOne: false;
            referencedRelation: "branches";
            referencedColumns: ["id"];
          },
        ];
      };
      courses: {
        Row: {
          id: string;
          code: string;
          title: string;
          description: string | null;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          code: string;
          title: string;
          description?: string | null;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          code?: string;
          title?: string;
          description?: string | null;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      course_modules: {
        Row: {
          id: string;
          course_id: string;
          title: string;
          description: string | null;
          sort_order: number;
          max_practical_score: number;
          max_theoretical_score: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          course_id: string;
          title: string;
          description?: string | null;
          sort_order: number;
          max_practical_score?: number;
          max_theoretical_score?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          course_id?: string;
          title?: string;
          description?: string | null;
          sort_order?: number;
          max_practical_score?: number;
          max_theoretical_score?: number;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "course_modules_course_id_fkey";
            columns: ["course_id"];
            isOneToOne: false;
            referencedRelation: "courses";
            referencedColumns: ["id"];
          },
        ];
      };
      cohorts: {
        Row: {
          id: string;
          branch_id: string;
          course_id: string;
          name: string;
          start_date: string;
          end_date: string;
          feedback_token: string;
          is_feedback_open: boolean;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          branch_id: string;
          course_id: string;
          name: string;
          start_date: string;
          end_date: string;
          feedback_token?: string;
          is_feedback_open?: boolean;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          branch_id?: string;
          course_id?: string;
          name?: string;
          start_date?: string;
          end_date?: string;
          feedback_token?: string;
          is_feedback_open?: boolean;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "cohorts_branch_id_fkey";
            columns: ["branch_id"];
            isOneToOne: false;
            referencedRelation: "branches";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "cohorts_course_id_fkey";
            columns: ["course_id"];
            isOneToOne: false;
            referencedRelation: "courses";
            referencedColumns: ["id"];
          },
        ];
      };
      trainee_id_counters: {
        Row: {
          branch_id: string;
          year_two_digit: string;
          last_number: number;
        };
        Insert: {
          branch_id: string;
          year_two_digit: string;
          last_number?: number;
        };
        Update: {
          branch_id?: string;
          year_two_digit?: string;
          last_number?: number;
        };
        Relationships: [
          {
            foreignKeyName: "trainee_id_counters_branch_id_fkey";
            columns: ["branch_id"];
            isOneToOne: false;
            referencedRelation: "branches";
            referencedColumns: ["id"];
          },
        ];
      };
      trainees: {
        Row: {
          id: string;
          trainee_code: string;
          branch_id: string;
          full_name: string;
          gender: GenderType;
          age: number;
          phone: string;
          email: string | null;
          photo_path: string | null;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          trainee_code?: string;
          branch_id: string;
          full_name: string;
          gender: GenderType;
          age: number;
          phone: string;
          email?: string | null;
          photo_path?: string | null;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          trainee_code?: string;
          branch_id?: string;
          full_name?: string;
          gender?: GenderType;
          age?: number;
          phone?: string;
          email?: string | null;
          photo_path?: string | null;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "trainees_branch_id_fkey";
            columns: ["branch_id"];
            isOneToOne: false;
            referencedRelation: "branches";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "trainees_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      enrollments: {
        Row: {
          id: string;
          trainee_id: string;
          cohort_id: string;
          branch_id: string;
          status: EnrollmentStatus;
          enrolled_at: string;
          completed_at: string | null;
          dropout_reason: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          trainee_id: string;
          cohort_id: string;
          branch_id?: string;
          status?: EnrollmentStatus;
          enrolled_at?: string;
          completed_at?: string | null;
          dropout_reason?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          trainee_id?: string;
          cohort_id?: string;
          branch_id?: string;
          status?: EnrollmentStatus;
          enrolled_at?: string;
          completed_at?: string | null;
          dropout_reason?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "enrollments_trainee_id_fkey";
            columns: ["trainee_id"];
            isOneToOne: false;
            referencedRelation: "trainees";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "enrollments_cohort_id_fkey";
            columns: ["cohort_id"];
            isOneToOne: false;
            referencedRelation: "cohorts";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "enrollments_branch_id_fkey";
            columns: ["branch_id"];
            isOneToOne: false;
            referencedRelation: "branches";
            referencedColumns: ["id"];
          },
        ];
      };
      attendance_records: {
        Row: {
          id: string;
          enrollment_id: string;
          cohort_id: string;
          branch_id: string;
          session_date: string;
          status: AttendanceStatus;
          notes: string | null;
          recorded_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          enrollment_id: string;
          cohort_id?: string;
          branch_id?: string;
          session_date: string;
          status?: AttendanceStatus;
          notes?: string | null;
          recorded_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          enrollment_id?: string;
          cohort_id?: string;
          branch_id?: string;
          session_date?: string;
          status?: AttendanceStatus;
          notes?: string | null;
          recorded_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "attendance_records_enrollment_id_fkey";
            columns: ["enrollment_id"];
            isOneToOne: false;
            referencedRelation: "enrollments";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "attendance_records_cohort_id_fkey";
            columns: ["cohort_id"];
            isOneToOne: false;
            referencedRelation: "cohorts";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "attendance_records_branch_id_fkey";
            columns: ["branch_id"];
            isOneToOne: false;
            referencedRelation: "branches";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "attendance_records_recorded_by_fkey";
            columns: ["recorded_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      module_progress: {
        Row: {
          id: string;
          enrollment_id: string;
          module_id: string;
          branch_id: string;
          is_completed: boolean;
          completed_at: string | null;
          practical_score: number | null;
          theoretical_score: number | null;
          updated_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          enrollment_id: string;
          module_id: string;
          branch_id?: string;
          is_completed?: boolean;
          completed_at?: string | null;
          practical_score?: number | null;
          theoretical_score?: number | null;
          updated_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          enrollment_id?: string;
          module_id?: string;
          branch_id?: string;
          is_completed?: boolean;
          completed_at?: string | null;
          practical_score?: number | null;
          theoretical_score?: number | null;
          updated_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "module_progress_enrollment_id_fkey";
            columns: ["enrollment_id"];
            isOneToOne: false;
            referencedRelation: "enrollments";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "module_progress_module_id_fkey";
            columns: ["module_id"];
            isOneToOne: false;
            referencedRelation: "course_modules";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "module_progress_branch_id_fkey";
            columns: ["branch_id"];
            isOneToOne: false;
            referencedRelation: "branches";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "module_progress_updated_by_fkey";
            columns: ["updated_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      trainer_feedback: {
        Row: {
          id: string;
          enrollment_id: string;
          module_id: string | null;
          branch_id: string;
          trainer_id: string | null;
          period_label: string;
          strengths: string;
          areas_for_improvement: string;
          conduct_notes: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          enrollment_id: string;
          module_id?: string | null;
          branch_id?: string;
          trainer_id?: string | null;
          period_label: string;
          strengths: string;
          areas_for_improvement: string;
          conduct_notes?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          enrollment_id?: string;
          module_id?: string | null;
          branch_id?: string;
          trainer_id?: string | null;
          period_label?: string;
          strengths?: string;
          areas_for_improvement?: string;
          conduct_notes?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "trainer_feedback_enrollment_id_fkey";
            columns: ["enrollment_id"];
            isOneToOne: false;
            referencedRelation: "enrollments";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "trainer_feedback_module_id_fkey";
            columns: ["module_id"];
            isOneToOne: false;
            referencedRelation: "course_modules";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "trainer_feedback_branch_id_fkey";
            columns: ["branch_id"];
            isOneToOne: false;
            referencedRelation: "branches";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "trainer_feedback_trainer_id_fkey";
            columns: ["trainer_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      trainee_feedback: {
        Row: {
          id: string;
          cohort_id: string;
          branch_id: string;
          is_anonymous: boolean;
          trainee_code_optional: string | null;
          trainer_rating: number;
          venue_rating: number;
          overall_rating: number;
          comments: string | null;
          challenges: string | null;
          submitted_at: string;
        };
        Insert: {
          id?: string;
          cohort_id: string;
          branch_id: string;
          is_anonymous?: boolean;
          trainee_code_optional?: string | null;
          trainer_rating: number;
          venue_rating: number;
          overall_rating: number;
          comments?: string | null;
          challenges?: string | null;
          submitted_at?: string;
        };
        Update: {
          id?: string;
          cohort_id?: string;
          branch_id?: string;
          is_anonymous?: boolean;
          trainee_code_optional?: string | null;
          trainer_rating?: number;
          venue_rating?: number;
          overall_rating?: number;
          comments?: string | null;
          challenges?: string | null;
          submitted_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "trainee_feedback_cohort_id_fkey";
            columns: ["cohort_id"];
            isOneToOne: false;
            referencedRelation: "cohorts";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "trainee_feedback_branch_id_fkey";
            columns: ["branch_id"];
            isOneToOne: false;
            referencedRelation: "branches";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      v_enrollment_summary: {
        Row: {
          enrollment_id: string;
          branch_id: string;
          branch_code: string;
          branch_name: string;
          cohort_id: string;
          cohort_name: string;
          start_date: string;
          end_date: string;
          course_id: string;
          course_title: string;
          trainee_id: string;
          trainee_code: string;
          trainee_name: string;
          gender: GenderType;
          age: number;
          phone: string;
          status: EnrollmentStatus;
          enrolled_at: string;
          completed_at: string | null;
          total_modules: number;
          completed_modules: number;
          progress_percent: number;
          avg_practical_score: number | null;
          avg_theoretical_score: number | null;
          total_attendance_sessions: number;
          present_sessions: number;
        };
        Relationships: [];
      };
    };
    Functions: {
      generate_trainee_code: {
        Args: {
          p_branch_id: string;
        };
        Returns: string;
      };
      get_my_role: {
        Args: Record<PropertyKey, never>;
        Returns: UserRole | null;
      };
      get_my_branch_id: {
        Args: Record<PropertyKey, never>;
        Returns: string | null;
      };
      is_super_admin: {
        Args: Record<PropertyKey, never>;
        Returns: boolean;
      };
      can_access_branch: {
        Args: {
          p_branch_id: string;
        };
        Returns: boolean;
      };
      get_cohort_feedback_info: {
        Args: {
          p_feedback_token: string;
        };
        Returns: {
          cohort_name: string;
          course_title: string;
          branch_name: string;
          is_feedback_open: boolean;
        }[];
      };
      submit_public_trainee_feedback: {
        Args: {
          p_feedback_token: string;
          p_is_anonymous: boolean;
          p_trainee_code_optional: string | null;
          p_trainer_rating: number;
          p_venue_rating: number;
          p_overall_rating: number;
          p_comments: string | null;
          p_challenges: string | null;
        };
        Returns: string;
      };
    };
    Enums: {
      user_role: UserRole;
      gender_type: GenderType;
      enrollment_status: EnrollmentStatus;
      attendance_status: AttendanceStatus;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
}

export type Tables<T extends keyof Database["public"]["Tables"]> =
  Database["public"]["Tables"][T]["Row"];
export type TablesInsert<T extends keyof Database["public"]["Tables"]> =
  Database["public"]["Tables"][T]["Insert"];
export type TablesUpdate<T extends keyof Database["public"]["Tables"]> =
  Database["public"]["Tables"][T]["Update"];
export type Views<T extends keyof Database["public"]["Views"]> =
  Database["public"]["Views"][T]["Row"];
export type Enums<T extends keyof Database["public"]["Enums"]> =
  Database["public"]["Enums"][T];
