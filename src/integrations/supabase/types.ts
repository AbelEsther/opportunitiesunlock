export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.2"
  }
  public: {
    Tables: {
      certificates: {
        Row: {
          code: string
          created_at: string
          id: string
          issued_by: string
          issued_on: string
          programme: string
          student_id: string
        }
        ComputedFields: never
        Insert: {
          code?: string
          created_at?: string
          id?: string
          issued_by?: string
          issued_on?: string
          programme: string
          student_id: string
        }
        Update: {
          code?: string
          created_at?: string
          id?: string
          issued_by?: string
          issued_on?: string
          programme?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "certificates_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["user_id"]
          },
        ]
      }
      courses: {
        Row: {
          approved: boolean
          approved_at: string | null
          checked_on: string
          choose_count: number | null
          choose_from: string[]
          course: string
          created_at: string
          id: string
          o_level: string
          required_subjects: string[]
          source_name: string
          source_url: string
          special: string | null
          university: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          approved?: boolean
          approved_at?: string | null
          checked_on: string
          choose_count?: number | null
          choose_from?: string[]
          course: string
          created_at?: string
          id?: string
          o_level?: string
          required_subjects?: string[]
          source_name: string
          source_url: string
          special?: string | null
          university: string
          updated_at?: string
        }
        Update: {
          approved?: boolean
          approved_at?: string | null
          checked_on?: string
          choose_count?: number | null
          choose_from?: string[]
          course?: string
          created_at?: string
          id?: string
          o_level?: string
          required_subjects?: string[]
          source_name?: string
          source_url?: string
          special?: string | null
          university?: string
          updated_at?: string
        }
        Relationships: []
      }
      key_dates: {
        Row: {
          approved: boolean
          approved_at: string | null
          checked_on: string
          created_at: string
          ends_on: string | null
          id: string
          note: string
          source_name: string
          source_url: string
          starts_on: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          approved?: boolean
          approved_at?: string | null
          checked_on: string
          created_at?: string
          ends_on?: string | null
          id?: string
          note?: string
          source_name: string
          source_url: string
          starts_on?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          approved?: boolean
          approved_at?: string | null
          checked_on?: string
          created_at?: string
          ends_on?: string | null
          id?: string
          note?: string
          source_name?: string
          source_url?: string
          starts_on?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      mentors: {
        Row: {
          bio: string
          created_at: string
          experience: string
          full_name: string
          motivation: string
          review_note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: Database["public"]["Enums"]["mentor_status"]
          subjects: string[]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          bio: string
          created_at?: string
          experience: string
          full_name: string
          motivation: string
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["mentor_status"]
          subjects: string[]
          user_id: string
        }
        Update: {
          bio?: string
          created_at?: string
          experience?: string
          full_name?: string
          motivation?: string
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["mentor_status"]
          subjects?: string[]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "mentors_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      parent_updates: {
        Row: {
          active: boolean | null
          created_at: string
          parent_consented_at: string | null
          parent_recorded_by: string | null
          parent_stopped_at: string | null
          student_consented_at: string | null
          student_id: string
          student_stopped_at: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: never
          created_at?: string
          parent_consented_at?: string | null
          parent_recorded_by?: string | null
          parent_stopped_at?: string | null
          student_consented_at?: string | null
          student_id: string
          student_stopped_at?: string | null
          updated_at?: string
        }
        Update: {
          active?: never
          created_at?: string
          parent_consented_at?: string | null
          parent_recorded_by?: string | null
          parent_stopped_at?: string | null
          student_consented_at?: string | null
          student_id?: string
          student_stopped_at?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "parent_updates_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: true
            referencedRelation: "students"
            referencedColumns: ["user_id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          email: string
          suspended: boolean
          suspended_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          suspended?: boolean
          suspended_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          email?: string
          suspended?: boolean
          suspended_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      report_rate_limits: {
        Row: {
          message_count: number
          sender_key: string
          updated_at: string
          window_started_at: string
        }
        ComputedFields: never
        Insert: {
          message_count: number
          sender_key: string
          updated_at?: string
          window_started_at: string
        }
        Update: {
          message_count?: number
          sender_key?: string
          updated_at?: string
          window_started_at?: string
        }
        Relationships: []
      }
      reports: {
        Row: {
          created_at: string
          email: string | null
          id: string
          message: string
          status: Database["public"]["Enums"]["report_status"]
          type: Database["public"]["Enums"]["report_type"]
          updated_at: string
          urgent: boolean | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email?: string | null
          id?: string
          message: string
          status?: Database["public"]["Enums"]["report_status"]
          type: Database["public"]["Enums"]["report_type"]
          updated_at?: string
          urgent?: never
        }
        Update: {
          created_at?: string
          email?: string | null
          id?: string
          message?: string
          status?: Database["public"]["Enums"]["report_status"]
          type?: Database["public"]["Enums"]["report_type"]
          updated_at?: string
          urgent?: never
        }
        Relationships: []
      }
      scholarships: {
        Row: {
          approved: boolean
          approved_at: string | null
          checked_on: string
          created_at: string
          deadline: string | null
          description: string
          eligibility: string
          id: string
          name: string
          provider: string
          source_name: string
          source_url: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          approved?: boolean
          approved_at?: string | null
          checked_on: string
          created_at?: string
          deadline?: string | null
          description?: string
          eligibility?: string
          id?: string
          name: string
          provider: string
          source_name: string
          source_url: string
          updated_at?: string
        }
        Update: {
          approved?: boolean
          approved_at?: string | null
          checked_on?: string
          created_at?: string
          deadline?: string | null
          description?: string
          eligibility?: string
          id?: string
          name?: string
          provider?: string
          source_name?: string
          source_url?: string
          updated_at?: string
        }
        Relationships: []
      }
      school_teachers: {
        Row: {
          created_at: string
          mentor_id: string
          school_id: string
          status: Database["public"]["Enums"]["school_teacher_status"]
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          mentor_id: string
          school_id: string
          status?: Database["public"]["Enums"]["school_teacher_status"]
        }
        Update: {
          created_at?: string
          mentor_id?: string
          school_id?: string
          status?: Database["public"]["Enums"]["school_teacher_status"]
        }
        Relationships: [
          {
            foreignKeyName: "school_teachers_mentor_id_fkey"
            columns: ["mentor_id"]
            isOneToOne: true
            referencedRelation: "mentors"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "school_teachers_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      schools: {
        Row: {
          contact_name: string
          contact_role: string
          created_at: string
          id: string
          name: string
          owner_id: string
          phone: string
          state: string
          status: Database["public"]["Enums"]["school_status"]
          student_code: string
          student_limit: number
          teacher_code: string
          teacher_limit: number
          town: string
        }
        ComputedFields: never
        Insert: {
          contact_name: string
          contact_role: string
          created_at?: string
          id?: string
          name: string
          owner_id: string
          phone: string
          state: string
          status?: Database["public"]["Enums"]["school_status"]
          student_code: string
          student_limit?: number
          teacher_code: string
          teacher_limit?: number
          town: string
        }
        Update: {
          contact_name?: string
          contact_role?: string
          created_at?: string
          id?: string
          name?: string
          owner_id?: string
          phone?: string
          state?: string
          status?: Database["public"]["Enums"]["school_status"]
          student_code?: string
          student_limit?: number
          teacher_code?: string
          teacher_limit?: number
          town?: string
        }
        Relationships: [
          {
            foreignKeyName: "schools_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      student_guardians: {
        Row: {
          created_at: string
          guardian_email: string
          guardian_name: string
          student_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          guardian_email: string
          guardian_name: string
          student_id: string
        }
        Update: {
          created_at?: string
          guardian_email?: string
          guardian_name?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_guardians_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: true
            referencedRelation: "students"
            referencedColumns: ["user_id"]
          },
        ]
      }
      student_stories: {
        Row: {
          approved: boolean
          approved_at: string | null
          created_at: string
          display_name: string
          exam_year: number | null
          id: string
          story: string
          updated_at: string
          withdrawn_at: string | null
        }
        ComputedFields: never
        Insert: {
          approved?: boolean
          approved_at?: string | null
          created_at?: string
          display_name: string
          exam_year?: number | null
          id?: string
          story: string
          updated_at?: string
          withdrawn_at?: string | null
        }
        Update: {
          approved?: boolean
          approved_at?: string | null
          created_at?: string
          display_name?: string
          exam_year?: number | null
          id?: string
          story?: string
          updated_at?: string
          withdrawn_at?: string | null
        }
        Relationships: []
      }
      student_story_permissions: {
        Row: {
          created_at: string
          is_under_18: boolean
          parent_permitted_on: string | null
          story_id: string
          student_id: string | null
          student_permitted_on: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          is_under_18: boolean
          parent_permitted_on?: string | null
          story_id: string
          student_id?: string | null
          student_permitted_on?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          is_under_18?: boolean
          parent_permitted_on?: string | null
          story_id?: string
          student_id?: string | null
          student_permitted_on?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_story_permissions_story_id_fkey"
            columns: ["story_id"]
            isOneToOne: true
            referencedRelation: "student_stories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_story_permissions_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["user_id"]
          },
        ]
      }
      students: {
        Row: {
          consent_recorded_at: string | null
          consent_recorded_by: string | null
          consent_status: Database["public"]["Enums"]["consent_status"]
          consent_withdrawn_at: string | null
          consent_withdrawn_by: string | null
          created_at: string
          exam_year: number
          full_name: string
          is_adult: boolean
          linked_at: string | null
          mentor_id: string | null
          preferred_name: string
          school_id: string | null
          state: string
          subjects: string[]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          consent_recorded_at?: string | null
          consent_recorded_by?: string | null
          consent_status: Database["public"]["Enums"]["consent_status"]
          consent_withdrawn_at?: string | null
          consent_withdrawn_by?: string | null
          created_at?: string
          exam_year: number
          full_name: string
          is_adult: boolean
          linked_at?: string | null
          mentor_id?: string | null
          preferred_name: string
          school_id?: string | null
          state: string
          subjects: string[]
          user_id: string
        }
        Update: {
          consent_recorded_at?: string | null
          consent_recorded_by?: string | null
          consent_status?: Database["public"]["Enums"]["consent_status"]
          consent_withdrawn_at?: string | null
          consent_withdrawn_by?: string | null
          created_at?: string
          exam_year?: number
          full_name?: string
          is_adult?: boolean
          linked_at?: string | null
          mentor_id?: string | null
          preferred_name?: string
          school_id?: string | null
          state?: string
          subjects?: string[]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "students_mentor_id_fkey"
            columns: ["mentor_id"]
            isOneToOne: false
            referencedRelation: "mentors"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "students_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "students_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      study_results: {
        Row: {
          id: string
          kind: string
          right: number
          student_id: string
          subjects: string[]
          taken_at: string
          topics: NonNullable<Json>
          total: number
          week: number | null
        }
        ComputedFields: never
        Insert: {
          id: string
          kind: string
          right: number
          student_id: string
          subjects?: string[]
          taken_at?: string
          topics?: NonNullable<Json>
          total: number
          week?: number | null
        }
        Update: {
          id?: string
          kind?: string
          right?: number
          student_id?: string
          subjects?: string[]
          taken_at?: string
          topics?: NonNullable<Json>
          total?: number
          week?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "study_results_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["user_id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      account_is_active: { Args: { _user_id: string }; Returns: boolean }
      admin_link_student: {
        Args: { p_mentor_id?: string; p_student_id: string }
        Returns: undefined
      }
      admin_record_consent: {
        Args: { p_student_id: string }
        Returns: undefined
      }
      admin_review_mentor: {
        Args: {
          p_decision: Database["public"]["Enums"]["mentor_status"]
          p_mentor_id: string
          p_note?: string
        }
        Returns: undefined
      }
      admin_set_parent_updates_consent: {
        Args: { p_agree: boolean; p_student_id: string }
        Returns: undefined
      }
      admin_set_school: {
        Args: {
          p_school_id: string
          p_status: Database["public"]["Enums"]["school_status"]
          p_student_limit: number
          p_teacher_limit: number
        }
        Returns: undefined
      }
      admin_set_suspended: {
        Args: { p_suspended: boolean; p_user_id: string }
        Returns: undefined
      }
      admin_stats: {
        Args: Record<PropertyKey, never>
        Returns: {
          approved_mentors: number
          consent_waiting: number
          pending_mentors: number
          total_students: number
        }[]
      }
      admin_withdraw_consent: {
        Args: { p_student_id: string }
        Returns: undefined
      }
      apply_as_mentor: {
        Args: {
          p_bio: string
          p_experience: string
          p_full_name: string
          p_motivation: string
          p_subjects: string[]
        }
        Returns: undefined
      }
      dashboard_counts: {
        Args: Record<PropertyKey, never>
        Returns: {
          consent_waiting: number
          pending_mentors: number
          total_mentors: number
          total_students: number
        }[]
      }
      get_my_mentor: {
        Args: Record<PropertyKey, never>
        Returns: {
          full_name: string
          subjects: string[]
        }[]
      }
      get_my_school: {
        Args: Record<PropertyKey, never>
        Returns: {
          name: string
          school_status: Database["public"]["Enums"]["school_status"]
          state: string
          teacher_status: Database["public"]["Enums"]["school_teacher_status"]
          town: string
        }[]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_active_mentor: { Args: { _user_id: string }; Returns: boolean }
      join_school_as_student: { Args: { p_code: string }; Returns: undefined }
      join_school_as_teacher: {
        Args: {
          p_code: string
          p_full_name: string
          p_is_adult: boolean
          p_subjects: string[]
        }
        Returns: undefined
      }
      leave_school: { Args: Record<PropertyKey, never>; Returns: undefined }
      new_school_code: { Args: { p_prefix: string }; Returns: string }
      register_school: {
        Args: {
          p_contact_name: string
          p_contact_role: string
          p_name: string
          p_phone: string
          p_state: string
          p_town: string
        }
        Returns: undefined
      }
      register_student: {
        Args: {
          p_exam_year: number
          p_full_name: string
          p_guardian_email?: string
          p_guardian_name?: string
          p_is_adult: boolean
          p_preferred_name: string
          p_state: string
          p_subjects: string[]
        }
        Returns: undefined
      }
      school_assign_student: {
        Args: { p_mentor_id?: string; p_student_id: string }
        Returns: undefined
      }
      school_list_students: {
        Args: Record<PropertyKey, never>
        Returns: {
          consent_status: Database["public"]["Enums"]["consent_status"]
          exam_year: number
          full_name: string
          preferred_name: string
          student_id: string
          subjects: string[]
          teacher_id: string
          teacher_name: string
        }[]
      }
      school_list_teachers: {
        Args: Record<PropertyKey, never>
        Returns: {
          full_name: string
          joined_at: string
          mentor_id: string
          status: Database["public"]["Enums"]["school_teacher_status"]
          subjects: string[]
        }[]
      }
      school_new_code: { Args: { p_kind: string }; Returns: string }
      school_review_teacher: {
        Args: {
          p_decision: Database["public"]["Enums"]["school_teacher_status"]
          p_mentor_id: string
        }
        Returns: undefined
      }
      set_my_parent_updates: { Args: { p_agree: boolean }; Returns: undefined }
      story_permission_ok: { Args: { _story_id: string }; Returns: boolean }
      submit_report: {
        Args: {
          p_email?: string
          p_message: string
          p_type: Database["public"]["Enums"]["report_type"]
        }
        Returns: string
      }
      withdraw_my_story: { Args: { p_story_id: string }; Returns: undefined }
    }
    Enums: {
      app_role: "admin" | "student" | "mentor" | "school"
      consent_status: "not_required" | "pending" | "received"
      mentor_status: "pending" | "approved" | "declined"
      report_status: "new" | "in_progress" | "resolved"
      report_type:
        | "technical_problem"
        | "wrong_question"
        | "concern_about_person"
        | "something_else"
      school_status: "pending" | "active" | "paused"
      school_teacher_status: "pending" | "approved" | "removed"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "student", "mentor", "school"],
      consent_status: ["not_required", "pending", "received"],
      mentor_status: ["pending", "approved", "declined"],
      report_status: ["new", "in_progress", "resolved"],
      report_type: [
        "technical_problem",
        "wrong_question",
        "concern_about_person",
        "something_else",
      ],
      school_status: ["pending", "active", "paused"],
      school_teacher_status: ["pending", "approved", "removed"],
    },
  },
} as const
