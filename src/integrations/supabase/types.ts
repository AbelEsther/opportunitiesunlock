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
      students: {
        Row: {
          consent_recorded_at: string | null
          consent_recorded_by: string | null
          consent_status: Database["public"]["Enums"]["consent_status"]
          created_at: string
          exam_year: number
          full_name: string
          is_adult: boolean
          linked_at: string | null
          mentor_id: string | null
          preferred_name: string
          state: string
          subjects: string[]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          consent_recorded_at?: string | null
          consent_recorded_by?: string | null
          consent_status: Database["public"]["Enums"]["consent_status"]
          created_at?: string
          exam_year: number
          full_name: string
          is_adult: boolean
          linked_at?: string | null
          mentor_id?: string | null
          preferred_name: string
          state: string
          subjects: string[]
          user_id: string
        }
        Update: {
          consent_recorded_at?: string | null
          consent_recorded_by?: string | null
          consent_status?: Database["public"]["Enums"]["consent_status"]
          created_at?: string
          exam_year?: number
          full_name?: string
          is_adult?: boolean
          linked_at?: string | null
          mentor_id?: string | null
          preferred_name?: string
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
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_active_mentor: { Args: { _user_id: string }; Returns: boolean }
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
    }
    Enums: {
      app_role: "admin" | "student" | "mentor"
      consent_status: "not_required" | "pending" | "received"
      mentor_status: "pending" | "approved" | "declined"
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
      app_role: ["admin", "student", "mentor"],
      consent_status: ["not_required", "pending", "received"],
      mentor_status: ["pending", "approved", "declined"],
    },
  },
} as const
