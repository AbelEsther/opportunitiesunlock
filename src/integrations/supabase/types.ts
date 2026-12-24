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
      admin_invites: {
        Row: {
          accepted_at: string | null
          accepted_by: string | null
          created_at: string
          decided_at: string | null
          decided_by: string | null
          decided_email: string | null
          email: string
          expires_at: string | null
          id: string
          invited_by: string | null
          invited_email: string
          reason: string
          status: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          accepted_by?: string | null
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          decided_email?: string | null
          email: string
          expires_at?: string | null
          id?: string
          invited_by?: string | null
          invited_email: string
          reason: string
          status?: string
        }
        Update: {
          accepted_at?: string | null
          accepted_by?: string | null
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          decided_email?: string | null
          email?: string
          expires_at?: string | null
          id?: string
          invited_by?: string | null
          invited_email?: string
          reason?: string
          status?: string
        }
        Relationships: []
      }
      admin_log: {
        Row: {
          action: string
          actor: string | null
          actor_email: string | null
          actor_id: string | null
          actor_type: string | null
          at: string
          details: NonNullable<Json>
          groups: string[]
          id: number
          target: string | null
          target_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor?: string | null
          actor_email?: string | null
          actor_id?: string | null
          actor_type?: string | null
          at?: string
          details?: NonNullable<Json>
          groups?: string[]
          id?: never
          target?: string | null
          target_id?: string | null
        }
        Update: {
          action?: string
          actor?: string | null
          actor_email?: string | null
          actor_id?: string | null
          actor_type?: string | null
          at?: string
          details?: NonNullable<Json>
          groups?: string[]
          id?: never
          target?: string | null
          target_id?: string | null
        }
        Relationships: []
      }
      admin_names: {
        Row: {
          name: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          name: string
          updated_at?: string
          user_id: string
        }
        Update: {
          name?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "admin_names_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      admission_outcomes: {
        Row: {
          course: string
          institution: string
          proof: string | null
          student_id: string
          updated_at: string
          verified_at: string | null
          verified_by: string | null
          year: number
        }
        ComputedFields: never
        Insert: {
          course: string
          institution: string
          proof?: string | null
          student_id: string
          updated_at?: string
          verified_at?: string | null
          verified_by?: string | null
          year: number
        }
        Update: {
          course?: string
          institution?: string
          proof?: string | null
          student_id?: string
          updated_at?: string
          verified_at?: string | null
          verified_by?: string | null
          year?: number
        }
        Relationships: [
          {
            foreignKeyName: "admission_outcomes_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: true
            referencedRelation: "students"
            referencedColumns: ["user_id"]
          },
        ]
      }
      case_events: {
        Row: {
          by_email: string | null
          by_id: string | null
          concern_id: string | null
          created_at: string
          id: number
          message_id: string | null
          note: string | null
          status: string | null
        }
        ComputedFields: never
        Insert: {
          by_email?: string | null
          by_id?: string | null
          concern_id?: string | null
          created_at?: string
          id?: never
          message_id?: string | null
          note?: string | null
          status?: string | null
        }
        Update: {
          by_email?: string | null
          by_id?: string | null
          concern_id?: string | null
          created_at?: string
          id?: never
          message_id?: string | null
          note?: string | null
          status?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "case_events_concern_id_fkey"
            columns: ["concern_id"]
            isOneToOne: false
            referencedRelation: "live_concerns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "case_events_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "reports"
            referencedColumns: ["id"]
          },
        ]
      }
      case_replies: {
        Row: {
          body: string
          by_email: string | null
          by_id: string | null
          concern_id: string | null
          created_at: string
          from_admin: boolean
          id: number
          message_id: string | null
          read_at: string | null
        }
        ComputedFields: never
        Insert: {
          body: string
          by_email?: string | null
          by_id?: string | null
          concern_id?: string | null
          created_at?: string
          from_admin: boolean
          id?: never
          message_id?: string | null
          read_at?: string | null
        }
        Update: {
          body?: string
          by_email?: string | null
          by_id?: string | null
          concern_id?: string | null
          created_at?: string
          from_admin?: boolean
          id?: never
          message_id?: string | null
          read_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "case_replies_concern_id_fkey"
            columns: ["concern_id"]
            isOneToOne: false
            referencedRelation: "live_concerns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "case_replies_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "reports"
            referencedColumns: ["id"]
          },
        ]
      }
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
      chat_messages: {
        Row: {
          body: string
          chat_id: string
          created_at: string
          from_team: boolean
          id: number
          school_id: string | null
          sender: string | null
        }
        ComputedFields: never
        Insert: {
          body: string
          chat_id: string
          created_at?: string
          from_team?: boolean
          id?: never
          school_id?: string | null
          sender?: string | null
        }
        Update: {
          body?: string
          chat_id?: string
          created_at?: string
          from_team?: boolean
          id?: never
          school_id?: string | null
          sender?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "chat_messages_chat_id_fkey"
            columns: ["chat_id"]
            isOneToOne: false
            referencedRelation: "chats"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chat_messages_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_reads: {
        Row: {
          chat_id: string
          last_id: number
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          chat_id: string
          last_id: number
          user_id?: string | null
        }
        Update: {
          chat_id?: string
          last_id?: number
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "chat_reads_chat_id_fkey"
            columns: ["chat_id"]
            isOneToOne: false
            referencedRelation: "chats"
            referencedColumns: ["id"]
          },
        ]
      }
      chats: {
        Row: {
          a: string
          b: string | null
          created_at: string
          id: string
          last_at: string
          number: number
          stopped_by: string | null
          in_chat: boolean | null
          school_may_read: boolean | null
        }
        ComputedFields: "in_chat" | "school_may_read"
        Insert: {
          a: string
          b?: string | null
          created_at?: string
          id?: string
          last_at?: string
          number?: never
          stopped_by?: string | null
        }
        Update: {
          a?: string
          b?: string | null
          created_at?: string
          id?: string
          last_at?: string
          number?: never
          stopped_by?: string | null
        }
        Relationships: []
      }
      class_events: {
        Row: {
          by_id: string | null
          class_id: string
          created_at: string
          from_at: string | null
          id: number
          kind: string
          to_at: string | null
        }
        ComputedFields: never
        Insert: {
          by_id?: string | null
          class_id: string
          created_at?: string
          from_at?: string | null
          id?: never
          kind: string
          to_at?: string | null
        }
        Update: {
          by_id?: string | null
          class_id?: string
          created_at?: string
          from_at?: string | null
          id?: never
          kind?: string
          to_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "class_events_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "live_classes"
            referencedColumns: ["id"]
          },
        ]
      }
      class_request_askers: {
        Row: {
          created_at: string
          request_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          request_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          request_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "class_request_askers_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "live_requests"
            referencedColumns: ["id"]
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
      follow_up_notes: {
        Row: {
          body: string
          by_id: string | null
          created_at: string
          follow_up_id: string
          id: number
        }
        ComputedFields: never
        Insert: {
          body: string
          by_id?: string | null
          created_at?: string
          follow_up_id: string
          id?: never
        }
        Update: {
          body?: string
          by_id?: string | null
          created_at?: string
          follow_up_id?: string
          id?: never
        }
        Relationships: [
          {
            foreignKeyName: "follow_up_notes_follow_up_id_fkey"
            columns: ["follow_up_id"]
            isOneToOne: false
            referencedRelation: "follow_ups"
            referencedColumns: ["id"]
          },
        ]
      }
      follow_ups: {
        Row: {
          assigned_to: string | null
          created_at: string
          created_by: string | null
          due: string
          id: string
          person_id: string
          reason: string
          resolved_at: string | null
          resolved_by: string | null
        }
        ComputedFields: never
        Insert: {
          assigned_to?: string | null
          created_at?: string
          created_by?: string | null
          due: string
          id?: string
          person_id: string
          reason: string
          resolved_at?: string | null
          resolved_by?: string | null
        }
        Update: {
          assigned_to?: string | null
          created_at?: string
          created_by?: string | null
          due?: string
          id?: string
          person_id?: string
          reason?: string
          resolved_at?: string | null
          resolved_by?: string | null
        }
        Relationships: []
      }
      game_players: {
        Row: {
          answers: number[]
          ends_at: string | null
          finished_at: string | null
          joined_at: string
          name: string
          room_id: string
          started_at: string | null
          student_id: string
        }
        ComputedFields: never
        Insert: {
          answers?: number[]
          ends_at?: string | null
          finished_at?: string | null
          joined_at?: string
          name: string
          room_id: string
          started_at?: string | null
          student_id: string
        }
        Update: {
          answers?: number[]
          ends_at?: string | null
          finished_at?: string | null
          joined_at?: string
          name?: string
          room_id?: string
          started_at?: string | null
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "game_players_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "game_rooms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "game_players_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["user_id"]
          },
        ]
      }
      game_rooms: {
        Row: {
          audience: string
          closes_at: string
          code: string
          created_at: string
          host_id: string | null
          host_kind: string
          host_name: string
          id: string
          minutes: number
          questions: string[]
          subject: string
          title: string
          topics: string[]
        }
        ComputedFields: never
        Insert: {
          audience?: string
          closes_at: string
          code: string
          created_at?: string
          host_id?: string | null
          host_kind: string
          host_name: string
          id?: string
          minutes: number
          questions: string[]
          subject: string
          title: string
          topics?: string[]
        }
        Update: {
          audience?: string
          closes_at?: string
          code?: string
          created_at?: string
          host_id?: string | null
          host_kind?: string
          host_name?: string
          id?: string
          minutes?: number
          questions?: string[]
          subject?: string
          title?: string
          topics?: string[]
        }
        Relationships: []
      }
      group_pauses: {
        Row: {
          paused_at: string
          paused_by: string | null
          school_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          paused_at?: string
          paused_by?: string | null
          school_id: string
          user_id: string
        }
        Update: {
          paused_at?: string
          paused_by?: string | null
          school_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "group_pauses_paused_by_fkey"
            columns: ["paused_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "group_pauses_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "group_pauses_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      group_requests_done: {
        Row: {
          at: string
          class_id: string | null
          request_id: string
          school_id: string
        }
        ComputedFields: never
        Insert: {
          at?: string
          class_id?: string | null
          request_id: string
          school_id: string
        }
        Update: {
          at?: string
          class_id?: string | null
          request_id?: string
          school_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "group_requests_done_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "live_classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "group_requests_done_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "live_requests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "group_requests_done_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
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
      link_requests: {
        Row: {
          check_note: string | null
          checked_by: string | null
          created_at: string
          decided_at: string | null
          id: string
          is_assignment: boolean
          mentor_id: string | null
          passed_at: string | null
          refused_at: string | null
          replaces_mentor_id: string | null
          school_id: string | null
          status: string
          student_id: string
        }
        ComputedFields: never
        Insert: {
          check_note?: string | null
          checked_by?: string | null
          created_at?: string
          decided_at?: string | null
          id?: string
          is_assignment?: boolean
          mentor_id?: string | null
          passed_at?: string | null
          refused_at?: string | null
          replaces_mentor_id?: string | null
          school_id?: string | null
          status?: string
          student_id: string
        }
        Update: {
          check_note?: string | null
          checked_by?: string | null
          created_at?: string
          decided_at?: string | null
          id?: string
          is_assignment?: boolean
          mentor_id?: string | null
          passed_at?: string | null
          refused_at?: string | null
          replaces_mentor_id?: string | null
          school_id?: string | null
          status?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "link_requests_mentor_id_fkey"
            columns: ["mentor_id"]
            isOneToOne: false
            referencedRelation: "mentors"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "link_requests_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "link_requests_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["user_id"]
          },
        ]
      }
      live_attendance: {
        Row: {
          attended: boolean
          class_id: string
          excused: boolean
          joined_at: string | null
          marked_at: string | null
          marked_by: string | null
          stars: number | null
          student_id: string
          understood: string | null
        }
        ComputedFields: never
        Insert: {
          attended?: boolean
          class_id: string
          excused?: boolean
          joined_at?: string | null
          marked_at?: string | null
          marked_by?: string | null
          stars?: number | null
          student_id: string
          understood?: string | null
        }
        Update: {
          attended?: boolean
          class_id?: string
          excused?: boolean
          joined_at?: string | null
          marked_at?: string | null
          marked_by?: string | null
          stars?: number | null
          student_id?: string
          understood?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "live_attendance_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "live_classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "live_attendance_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["user_id"]
          },
        ]
      }
      live_class_questions: {
        Row: {
          body: string
          class_id: string
          created_at: string
          id: string
          student_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          class_id: string
          created_at?: string
          id?: string
          student_id: string
        }
        Update: {
          body?: string
          class_id?: string
          created_at?: string
          id?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_class_questions_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "live_classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "live_class_questions_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["user_id"]
          },
        ]
      }
      live_classes: {
        Row: {
          audience: string
          by_ou: boolean
          cancelled: boolean
          created_at: string
          description: string
          host_id: string | null
          host_name: string
          id: string
          meeting_url: string
          minutes: number
          notes_url: string | null
          practice_after: boolean
          quiz_id: string | null
          recorded: boolean
          replay_url: string | null
          school_id: string | null
          starts_at: string
          subject: string
          summary: string | null
          teacher_id: string | null
          teacher_name: string
          title: string
          topic: string
          live_can_run_class: boolean | null
        }
        ComputedFields: "live_can_run_class"
        Insert: {
          audience: string
          by_ou: boolean
          cancelled?: boolean
          created_at?: string
          description: string
          host_id?: string | null
          host_name: string
          id?: string
          meeting_url: string
          minutes: number
          notes_url?: string | null
          practice_after?: boolean
          quiz_id?: string | null
          recorded?: boolean
          replay_url?: string | null
          school_id?: string | null
          starts_at: string
          subject: string
          summary?: string | null
          teacher_id?: string | null
          teacher_name: string
          title: string
          topic: string
        }
        Update: {
          audience?: string
          by_ou?: boolean
          cancelled?: boolean
          created_at?: string
          description?: string
          host_id?: string | null
          host_name?: string
          id?: string
          meeting_url?: string
          minutes?: number
          notes_url?: string | null
          practice_after?: boolean
          quiz_id?: string | null
          recorded?: boolean
          replay_url?: string | null
          school_id?: string | null
          starts_at?: string
          subject?: string
          summary?: string | null
          teacher_id?: string | null
          teacher_name?: string
          title?: string
          topic?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_classes_quiz_id_fkey"
            columns: ["quiz_id"]
            isOneToOne: false
            referencedRelation: "live_quizzes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "live_classes_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "live_classes_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "mentors"
            referencedColumns: ["user_id"]
          },
        ]
      }
      live_concerns: {
        Row: {
          body: string
          class_id: string | null
          created_at: string
          id: string
          kind: string
          question: number | null
          quiz_id: string | null
          reporter_id: string | null
          resolved_at: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          body: string
          class_id?: string | null
          created_at?: string
          id?: string
          kind: string
          question?: number | null
          quiz_id?: string | null
          reporter_id?: string | null
          resolved_at?: string | null
          status?: string
        }
        Update: {
          body?: string
          class_id?: string | null
          created_at?: string
          id?: string
          kind?: string
          question?: number | null
          quiz_id?: string | null
          reporter_id?: string | null
          resolved_at?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_concerns_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "live_classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "live_concerns_quiz_id_fkey"
            columns: ["quiz_id"]
            isOneToOne: false
            referencedRelation: "live_quizzes"
            referencedColumns: ["id"]
          },
        ]
      }
      live_invites: {
        Row: {
          item_id: string
          student_id: string
        }
        ComputedFields: never
        Insert: {
          item_id: string
          student_id: string
        }
        Update: {
          item_id?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_invites_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["user_id"]
          },
        ]
      }
      live_notices: {
        Row: {
          body: string
          created_at: string
          id: string
          link: string | null
          read_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          id?: string
          link?: string | null
          read_at?: string | null
          user_id: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          link?: string | null
          read_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      live_quiz_attempts: {
        Row: {
          answers: NonNullable<Json>
          ends_at: string
          feedback: string | null
          nickname: string | null
          paper: NonNullable<Json>
          quiz_id: string
          started_at: string
          student_id: string
          submitted_at: string | null
        }
        ComputedFields: never
        Insert: {
          answers: NonNullable<Json>
          ends_at: string
          feedback?: string | null
          nickname?: string | null
          paper: NonNullable<Json>
          quiz_id: string
          started_at?: string
          student_id: string
          submitted_at?: string | null
        }
        Update: {
          answers?: NonNullable<Json>
          ends_at?: string
          feedback?: string | null
          nickname?: string | null
          paper?: NonNullable<Json>
          quiz_id?: string
          started_at?: string
          student_id?: string
          submitted_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "live_quiz_attempts_quiz_id_fkey"
            columns: ["quiz_id"]
            isOneToOne: false
            referencedRelation: "live_quizzes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "live_quiz_attempts_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["user_id"]
          },
        ]
      }
      live_quizzes: {
        Row: {
          audience: string
          by_ou: boolean
          closes_at: string
          created_at: string
          feedback: string | null
          host_id: string | null
          host_name: string
          id: string
          leaderboard: boolean
          minutes: number
          opens_at: string
          questions: NonNullable<Json>
          school_id: string | null
          status: string
          subject: string
          title: string
          live_can_run_quiz: boolean | null
        }
        ComputedFields: "live_can_run_quiz"
        Insert: {
          audience: string
          by_ou: boolean
          closes_at: string
          created_at?: string
          feedback?: string | null
          host_id?: string | null
          host_name: string
          id?: string
          leaderboard?: boolean
          minutes: number
          opens_at: string
          questions: NonNullable<Json>
          school_id?: string | null
          status?: string
          subject: string
          title: string
        }
        Update: {
          audience?: string
          by_ou?: boolean
          closes_at?: string
          created_at?: string
          feedback?: string | null
          host_id?: string | null
          host_name?: string
          id?: string
          leaderboard?: boolean
          minutes?: number
          opens_at?: string
          questions?: NonNullable<Json>
          school_id?: string | null
          status?: string
          subject?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_quizzes_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      live_request_votes: {
        Row: {
          created_at: string | null
          request_id: string
          student_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          request_id: string
          student_id: string
        }
        Update: {
          created_at?: string | null
          request_id?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_request_votes_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "live_requests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "live_request_votes_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["user_id"]
          },
        ]
      }
      live_requests: {
        Row: {
          class_id: string | null
          closed: boolean
          created_at: string
          id: string
          subject: string
          topic: string
        }
        ComputedFields: never
        Insert: {
          class_id?: string | null
          closed?: boolean
          created_at?: string
          id?: string
          subject: string
          topic: string
        }
        Update: {
          class_id?: string | null
          closed?: boolean
          created_at?: string
          id?: string
          subject?: string
          topic?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_requests_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "live_classes"
            referencedColumns: ["id"]
          },
        ]
      }
      log_requests: {
        Row: {
          approved: boolean | null
          asked_by: string | null
          asked_email: string
          created_at: string
          decided_at: string | null
          decided_email: string | null
          expires_at: string | null
          from_day: string
          id: string
          note: string | null
          reason: string
          school_id: string
          to_day: string
        }
        ComputedFields: never
        Insert: {
          approved?: boolean | null
          asked_by?: string | null
          asked_email: string
          created_at?: string
          decided_at?: string | null
          decided_email?: string | null
          expires_at?: string | null
          from_day: string
          id?: string
          note?: string | null
          reason: string
          school_id: string
          to_day: string
        }
        Update: {
          approved?: boolean | null
          asked_by?: string | null
          asked_email?: string
          created_at?: string
          decided_at?: string | null
          decided_email?: string | null
          expires_at?: string | null
          from_day?: string
          id?: string
          note?: string | null
          reason?: string
          school_id?: string
          to_day?: string
        }
        Relationships: [
          {
            foreignKeyName: "log_requests_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      mentor_applications: {
        Row: {
          approach: string
          code_version: string
          confirmed_at: string
          country: string
          course: string
          current_role_text: string
          cv: string | null
          days: string[]
          hours_per_week: number
          independent: boolean
          institution: string
          linkedin: string | null
          max_students: number
          photo: string
          qualification: string
          state: string
          time_zone: string
          times: string[]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          approach: string
          code_version: string
          confirmed_at?: string
          country: string
          course: string
          current_role_text: string
          cv?: string | null
          days: string[]
          hours_per_week: number
          independent?: boolean
          institution: string
          linkedin?: string | null
          max_students: number
          photo: string
          qualification: string
          state: string
          time_zone: string
          times: string[]
          user_id: string
        }
        Update: {
          approach?: string
          code_version?: string
          confirmed_at?: string
          country?: string
          course?: string
          current_role_text?: string
          cv?: string | null
          days?: string[]
          hours_per_week?: number
          independent?: boolean
          institution?: string
          linkedin?: string | null
          max_students?: number
          photo?: string
          qualification?: string
          state?: string
          time_zone?: string
          times?: string[]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "mentor_applications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "mentors"
            referencedColumns: ["user_id"]
          },
        ]
      }
      mentor_ask_given: {
        Row: {
          ask_id: string
          at: string
          student_id: string
        }
        ComputedFields: never
        Insert: {
          ask_id: string
          at?: string
          student_id: string
        }
        Update: {
          ask_id?: string
          at?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "mentor_ask_given_ask_id_fkey"
            columns: ["ask_id"]
            isOneToOne: false
            referencedRelation: "mentor_asks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mentor_ask_given_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["user_id"]
          },
        ]
      }
      mentor_asks: {
        Row: {
          created_at: string
          days: string[]
          decided_at: string | null
          decided_by: string | null
          from_day: string | null
          hours: number | null
          id: string
          kind: string
          mentor_id: string
          note: string | null
          places: number | null
          reason: string | null
          status: string
          student_id: string | null
          times: string[]
          until_day: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          days?: string[]
          decided_at?: string | null
          decided_by?: string | null
          from_day?: string | null
          hours?: number | null
          id?: string
          kind: string
          mentor_id: string
          note?: string | null
          places?: number | null
          reason?: string | null
          status?: string
          student_id?: string | null
          times?: string[]
          until_day?: string | null
        }
        Update: {
          created_at?: string
          days?: string[]
          decided_at?: string | null
          decided_by?: string | null
          from_day?: string | null
          hours?: number | null
          id?: string
          kind?: string
          mentor_id?: string
          note?: string | null
          places?: number | null
          reason?: string | null
          status?: string
          student_id?: string | null
          times?: string[]
          until_day?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "mentor_asks_mentor_id_fkey"
            columns: ["mentor_id"]
            isOneToOne: false
            referencedRelation: "mentors"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "mentor_asks_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["user_id"]
          },
        ]
      }
      mentors: {
        Row: {
          bio: string
          created_at: string
          experience: string
          full_name: string
          member_number: number | null
          mentor_code: string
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
          member_number?: number | null
          mentor_code?: string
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
          member_number?: number | null
          mentor_code?: string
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
      person_details: {
        Row: {
          age: number
          age_on: string
          gender: string
          socials: NonNullable<Json>
          updated_at: string
          user_id: string
          whatsapp: string | null
        }
        ComputedFields: never
        Insert: {
          age: number
          age_on?: string
          gender: string
          socials?: NonNullable<Json>
          updated_at?: string
          user_id: string
          whatsapp?: string | null
        }
        Update: {
          age?: number
          age_on?: string
          gender?: string
          socials?: NonNullable<Json>
          updated_at?: string
          user_id?: string
          whatsapp?: string | null
        }
        Relationships: []
      }
      platform_owner: {
        Row: {
          offered_at: string | null
          offered_to: string | null
          only_one: boolean
          since: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          offered_at?: string | null
          offered_to?: string | null
          only_one?: boolean
          since?: string
          user_id: string
        }
        Update: {
          offered_at?: string | null
          offered_to?: string | null
          only_one?: boolean
          since?: string
          user_id?: string
        }
        Relationships: []
      }
      play_campus: {
        Row: {
          at: string
          place: string
          round_id: string | null
          student_id: string
          subject: string
          topic: string | null
        }
        ComputedFields: never
        Insert: {
          at?: string
          place: string
          round_id?: string | null
          student_id: string
          subject: string
          topic?: string | null
        }
        Update: {
          at?: string
          place?: string
          round_id?: string | null
          student_id?: string
          subject?: string
          topic?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "play_campus_round_id_fkey"
            columns: ["round_id"]
            isOneToOne: false
            referencedRelation: "play_rounds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "play_campus_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "play_profiles"
            referencedColumns: ["student_id"]
          },
        ]
      }
      play_competitions: {
        Row: {
          audience: string
          by_ou: boolean
          closes_at: string
          count: number
          created_at: string
          host_id: string | null
          host_name: string
          id: string
          minutes: number
          opens_at: string
          questions: string[] | null
          school_id: string | null
          style: string
          subject: string
          title: string
          topics: string[]
          play_invited: {
            preferred_name: string
            student_id: string
          } | null
          play_runs: boolean | null
        }
        ComputedFields: "play_invited" | "play_runs"
        Insert: {
          audience: string
          by_ou: boolean
          closes_at: string
          count: number
          created_at?: string
          host_id?: string | null
          host_name: string
          id?: string
          minutes: number
          opens_at: string
          questions?: string[] | null
          school_id?: string | null
          style?: string
          subject: string
          title: string
          topics?: string[]
        }
        Update: {
          audience?: string
          by_ou?: boolean
          closes_at?: string
          count?: number
          created_at?: string
          host_id?: string | null
          host_name?: string
          id?: string
          minutes?: number
          opens_at?: string
          questions?: string[] | null
          school_id?: string | null
          style?: string
          subject?: string
          title?: string
          topics?: string[]
        }
        Relationships: [
          {
            foreignKeyName: "play_competitions_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      play_days: {
        Row: {
          day: string
          item: string
        }
        ComputedFields: never
        Insert: {
          day: string
          item: string
        }
        Update: {
          day?: string
          item?: string
        }
        Relationships: [
          {
            foreignKeyName: "play_days_item_fkey"
            columns: ["item"]
            isOneToOne: false
            referencedRelation: "play_items"
            referencedColumns: ["id"]
          },
        ]
      }
      play_duel_invites: {
        Row: {
          created_at: string
          duel_id: string
          invited_by: string
          student_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          duel_id: string
          invited_by: string
          student_id: string
        }
        Update: {
          created_at?: string
          duel_id?: string
          invited_by?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "play_duel_invites_duel_id_fkey"
            columns: ["duel_id"]
            isOneToOne: false
            referencedRelation: "play_duels"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "play_duel_invites_invited_by_fkey"
            columns: ["invited_by"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "play_duel_invites_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["user_id"]
          },
        ]
      }
      play_duels: {
        Row: {
          code: string | null
          created_at: string
          creator: string
          ended_at: string | null
          expires_at: string | null
          id: string
          live: boolean
          open: boolean
          opponent: string | null
          paused_until: string | null
          pauses: number
          questions: string[]
          ranked: boolean
          subject: string
          duel_paused: boolean | null
        }
        ComputedFields: "duel_paused"
        Insert: {
          code?: string | null
          created_at?: string
          creator: string
          ended_at?: string | null
          expires_at?: string | null
          id?: string
          live?: boolean
          open: boolean
          opponent?: string | null
          paused_until?: string | null
          pauses?: number
          questions: string[]
          ranked: boolean
          subject: string
        }
        Update: {
          code?: string | null
          created_at?: string
          creator?: string
          ended_at?: string | null
          expires_at?: string | null
          id?: string
          live?: boolean
          open?: boolean
          opponent?: string | null
          paused_until?: string | null
          pauses?: number
          questions?: string[]
          ranked?: boolean
          subject?: string
        }
        Relationships: [
          {
            foreignKeyName: "play_duels_creator_fkey"
            columns: ["creator"]
            isOneToOne: false
            referencedRelation: "play_profiles"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "play_duels_opponent_fkey"
            columns: ["opponent"]
            isOneToOne: false
            referencedRelation: "play_profiles"
            referencedColumns: ["student_id"]
          },
        ]
      }
      play_earned: {
        Row: {
          at: string
          question: string
          student_id: string
        }
        ComputedFields: never
        Insert: {
          at?: string
          question: string
          student_id: string
        }
        Update: {
          at?: string
          question?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "play_earned_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "play_profiles"
            referencedColumns: ["student_id"]
          },
        ]
      }
      play_items: {
        Row: {
          answer: number
          created_at: string
          decided_at: string | null
          decided_email: string | null
          id: string
          kind: string
          number: number
          options: string[]
          prompt: string
          status: string
          subject: string
          topic: string
          updated_at: string
          why: string
          item_shown: Json | null
        }
        ComputedFields: "item_shown"
        Insert: {
          answer: number
          created_at?: string
          decided_at?: string | null
          decided_email?: string | null
          id?: string
          kind: string
          number?: never
          options: string[]
          prompt: string
          status?: string
          subject: string
          topic: string
          updated_at?: string
          why: string
        }
        Update: {
          answer?: number
          created_at?: string
          decided_at?: string | null
          decided_email?: string | null
          id?: string
          kind?: string
          number?: never
          options?: string[]
          prompt?: string
          status?: string
          subject?: string
          topic?: string
          updated_at?: string
          why?: string
        }
        Relationships: []
      }
      play_paused: {
        Row: {
          at: string
          game: string
        }
        ComputedFields: never
        Insert: {
          at?: string
          game: string
        }
        Update: {
          at?: string
          game?: string
        }
        Relationships: []
      }
      play_profiles: {
        Row: {
          avatar: string
          colour: string
          created_at: string
          hidden: boolean
          nickname: string
          renamed_at: string
          student_id: string
        }
        ComputedFields: never
        Insert: {
          avatar: string
          colour: string
          created_at?: string
          hidden?: boolean
          nickname: string
          renamed_at?: string
          student_id: string
        }
        Update: {
          avatar?: string
          colour?: string
          created_at?: string
          hidden?: boolean
          nickname?: string
          renamed_at?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "play_profiles_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: true
            referencedRelation: "students"
            referencedColumns: ["user_id"]
          },
        ]
      }
      play_quests: {
        Row: {
          done_at: string
          team_id: string
          week: string
        }
        ComputedFields: never
        Insert: {
          done_at?: string
          team_id: string
          week: string
        }
        Update: {
          done_at?: string
          team_id?: string
          week?: string
        }
        Relationships: [
          {
            foreignKeyName: "play_quests_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "play_teams"
            referencedColumns: ["id"]
          },
        ]
      }
      play_rounds: {
        Row: {
          answers: Json | null
          competition_id: string | null
          correct: number
          counts_at: string | null
          duel_id: string | null
          ends_at: string
          finished_at: string | null
          game: string
          gives_xp: boolean
          id: string
          orders: NonNullable<Json>
          place: string | null
          points: number
          questions: string[]
          ranked: boolean
          removed_at: string | null
          started_at: string
          student_id: string
          subject: string
          team_id: string | null
          topic: string | null
          wrong: number
          xp: number
          play_odd: boolean | null
        }
        ComputedFields: "play_odd"
        Insert: {
          answers?: Json | null
          competition_id?: string | null
          correct?: number
          counts_at?: string | null
          duel_id?: string | null
          ends_at: string
          finished_at?: string | null
          game: string
          gives_xp: boolean
          id?: string
          orders: NonNullable<Json>
          place?: string | null
          points?: number
          questions: string[]
          ranked: boolean
          removed_at?: string | null
          started_at?: string
          student_id: string
          subject: string
          team_id?: string | null
          topic?: string | null
          wrong?: number
          xp?: number
        }
        Update: {
          answers?: Json | null
          competition_id?: string | null
          correct?: number
          counts_at?: string | null
          duel_id?: string | null
          ends_at?: string
          finished_at?: string | null
          game?: string
          gives_xp?: boolean
          id?: string
          orders?: NonNullable<Json>
          place?: string | null
          points?: number
          questions?: string[]
          ranked?: boolean
          removed_at?: string | null
          started_at?: string
          student_id?: string
          subject?: string
          team_id?: string | null
          topic?: string | null
          wrong?: number
          xp?: number
        }
        Relationships: [
          {
            foreignKeyName: "play_rounds_competition_id_fkey"
            columns: ["competition_id"]
            isOneToOne: false
            referencedRelation: "play_competitions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "play_rounds_duel_id_fkey"
            columns: ["duel_id"]
            isOneToOne: false
            referencedRelation: "play_duels"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "play_rounds_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "play_profiles"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "play_rounds_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "play_teams"
            referencedColumns: ["id"]
          },
        ]
      }
      play_team_members: {
        Row: {
          joined_at: string
          student_id: string
          team_id: string
        }
        ComputedFields: never
        Insert: {
          joined_at?: string
          student_id: string
          team_id: string
        }
        Update: {
          joined_at?: string
          student_id?: string
          team_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "play_team_members_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: true
            referencedRelation: "play_profiles"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "play_team_members_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "play_teams"
            referencedColumns: ["id"]
          },
        ]
      }
      play_teams: {
        Row: {
          avatar: string
          code: string
          colour: string
          created_at: string
          id: string
          maker: string | null
          name: string
        }
        ComputedFields: never
        Insert: {
          avatar: string
          code: string
          colour: string
          created_at?: string
          id?: string
          maker?: string | null
          name: string
        }
        Update: {
          avatar?: string
          code?: string
          colour?: string
          created_at?: string
          id?: string
          maker?: string | null
          name?: string
        }
        Relationships: []
      }
      profile_pictures: {
        Row: {
          image: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          image: string
          updated_at?: string
          user_id: string
        }
        Update: {
          image?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "profile_pictures_user_id_fkey"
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
      report_downloads: {
        Row: {
          at: string
          by_email: string
          by_id: string | null
          columns: string[]
          contact: boolean
          filters: NonNullable<Json>
          format: string
          id: number
          kind: string
          rows: number | null
        }
        ComputedFields: never
        Insert: {
          at?: string
          by_email: string
          by_id?: string | null
          columns: string[]
          contact?: boolean
          filters?: NonNullable<Json>
          format: string
          id?: never
          kind: string
          rows?: number | null
        }
        Update: {
          at?: string
          by_email?: string
          by_id?: string | null
          columns?: string[]
          contact?: boolean
          filters?: NonNullable<Json>
          format?: string
          id?: never
          kind?: string
          rows?: number | null
        }
        Relationships: []
      }
      report_pictures: {
        Row: {
          id: string
          picture: string
          position: number
          report_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          picture: string
          position: number
          report_id: string
        }
        Update: {
          id?: string
          picture?: string
          position?: number
          report_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "report_pictures_report_id_fkey"
            columns: ["report_id"]
            isOneToOne: false
            referencedRelation: "reports"
            referencedColumns: ["id"]
          },
        ]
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
          linked_at: string | null
          message: string
          status: Database["public"]["Enums"]["report_status"]
          type: Database["public"]["Enums"]["report_type"]
          updated_at: string
          urgent: boolean | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email?: string | null
          id?: string
          linked_at?: string | null
          message: string
          status?: Database["public"]["Enums"]["report_status"]
          type: Database["public"]["Enums"]["report_type"]
          updated_at?: string
          urgent?: never
          user_id?: string | null
        }
        Update: {
          created_at?: string
          email?: string | null
          id?: string
          linked_at?: string | null
          message?: string
          status?: Database["public"]["Enums"]["report_status"]
          type?: Database["public"]["Enums"]["report_type"]
          updated_at?: string
          urgent?: never
          user_id?: string | null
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
      school_admin_invites: {
        Row: {
          created_at: string
          email: string
          school_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          school_id: string
        }
        Update: {
          created_at?: string
          email?: string
          school_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_admin_invites_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: true
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      school_admins: {
        Row: {
          created_at: string
          full_name: string
          school_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          full_name: string
          school_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          full_name?: string
          school_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_admins_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: true
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      school_checks: {
        Row: {
          by_email: string | null
          by_id: string | null
          created_at: string
          school_id: string
        }
        ComputedFields: never
        Insert: {
          by_email?: string | null
          by_id?: string | null
          created_at?: string
          school_id: string
        }
        Update: {
          by_email?: string | null
          by_id?: string | null
          created_at?: string
          school_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_checks_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: true
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      school_logos: {
        Row: {
          image: string
          school_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          image: string
          school_id: string
          updated_at?: string
        }
        Update: {
          image?: string
          school_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_logos_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: true
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      school_teacher_invites: {
        Row: {
          created_at: string
          email: string
          full_name: string
          school_id: string
          subjects: string[]
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          full_name: string
          school_id: string
          subjects: string[]
        }
        Update: {
          created_at?: string
          email?: string
          full_name?: string
          school_id?: string
          subjects?: string[]
        }
        Relationships: [
          {
            foreignKeyName: "school_teacher_invites_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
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
          address: string | null
          approval_number: string | null
          check_needed: boolean
          contact_name: string
          contact_role: string
          created_at: string
          declared_at: string | null
          id: string
          kind: string
          name: string
          owner_id: string | null
          phone: string
          rejected_at: string | null
          review_note: string | null
          school_phone: string | null
          state: string
          status: Database["public"]["Enums"]["school_status"]
          student_code: string
          student_limit: number
          teacher_code: string
          teacher_limit: number
          town: string
          website: string | null
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          approval_number?: string | null
          check_needed?: boolean
          contact_name: string
          contact_role: string
          created_at?: string
          declared_at?: string | null
          id?: string
          kind?: string
          name: string
          owner_id?: string | null
          phone: string
          rejected_at?: string | null
          review_note?: string | null
          school_phone?: string | null
          state: string
          status?: Database["public"]["Enums"]["school_status"]
          student_code: string
          student_limit?: number
          teacher_code: string
          teacher_limit?: number
          town: string
          website?: string | null
        }
        Update: {
          address?: string | null
          approval_number?: string | null
          check_needed?: boolean
          contact_name?: string
          contact_role?: string
          created_at?: string
          declared_at?: string | null
          id?: string
          kind?: string
          name?: string
          owner_id?: string | null
          phone?: string
          rejected_at?: string | null
          review_note?: string | null
          school_phone?: string | null
          state?: string
          status?: Database["public"]["Enums"]["school_status"]
          student_code?: string
          student_limit?: number
          teacher_code?: string
          teacher_limit?: number
          town?: string
          website?: string | null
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
          member_number: number | null
          mentor_id: string | null
          preferred_name: string
          review_note: string | null
          review_status: string
          reviewed_at: string | null
          reviewed_by: string | null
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
          member_number?: number | null
          mentor_id?: string | null
          preferred_name: string
          review_note?: string | null
          review_status?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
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
          member_number?: number | null
          mentor_id?: string | null
          preferred_name?: string
          review_note?: string | null
          review_status?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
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
      study_progress: {
        Row: {
          data: NonNullable<Json>
          student_id: string
          updated_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          data: NonNullable<Json>
          student_id: string
          updated_at?: string
          version?: number
        }
        Update: {
          data?: NonNullable<Json>
          student_id?: string
          updated_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "study_progress_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: true
            referencedRelation: "students"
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
      accept_admin_invite: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      accept_ownership: { Args: Record<PropertyKey, never>; Returns: undefined }
      accept_school_admin_invite: {
        Args: { p_full_name: string }
        Returns: undefined
      }
      accept_school_invite: {
        Args: {
          p_full_name: string
          p_is_adult: boolean
          p_school_id: string
          p_subjects: string[]
        }
        Returns: undefined
      }
      account_for_email: { Args: { p_email: string }; Returns: string }
      account_is_active: { Args: { _user_id: string }; Returns: boolean }
      acts_as_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      add_follow_up_note: {
        Args: { p_body: string; p_id: string }
        Returns: undefined
      }
      add_teachers_to: {
        Args: { p_school: string; p_teachers: Json }
        Returns: number
      }
      admin_access: { Args: Record<PropertyKey, never>; Returns: Json }
      admin_activity: {
        Args: { p_before?: number; p_by?: string }
        Returns: Json
      }
      admin_add_teachers: {
        Args: { p_school: string; p_teachers: Json }
        Returns: number
      }
      admin_before_delete: { Args: { p_user: string }; Returns: undefined }
      admin_chats: { Args: Record<PropertyKey, never>; Returns: Json }
      admin_check_school: { Args: { p_school_id: string }; Returns: undefined }
      admin_class_board: { Args: Record<PropertyKey, never>; Returns: Json }
      admin_create_school: { Args: { p: Json }; Returns: string }
      admin_delete_empty_school: {
        Args: { p_school: string }
        Returns: undefined
      }
      admin_delete_failed: { Args: { p_user: string }; Returns: undefined }
      admin_downloads: { Args: Record<PropertyKey, never>; Returns: Json }
      admin_follow_ups: { Args: Record<PropertyKey, never>; Returns: Json }
      admin_full_cases: {
        Args: { p_id: string; p_source: string }
        Returns: Json
      }
      admin_hide_player: {
        Args: { p_hidden: boolean; p_student: string }
        Returns: undefined
      }
      admin_invite_school_admin: {
        Args: { p_email: string; p_school: string }
        Returns: undefined
      }
      admin_label: { Args: { p_id: string }; Returns: string }
      admin_link_student: {
        Args: { p_mentor_id?: string; p_student_id: string }
        Returns: undefined
      }
      admin_list_cases: { Args: { p_source: string }; Returns: Json }
      admin_mentor_application: { Args: { p_id: string }; Returns: Json }
      admin_mentor_cv: { Args: { p_id: string }; Returns: string }
      admin_mentor_limits: { Args: Record<PropertyKey, never>; Returns: Json }
      admin_move_mentor: {
        Args: { p_mentor: string; p_school?: string }
        Returns: undefined
      }
      admin_move_student: {
        Args: { p_school?: string; p_student: string }
        Returns: undefined
      }
      admin_open_case: {
        Args: { p_id: string; p_source: string }
        Returns: Json
      }
      admin_outcome: { Args: { p_student: string }; Returns: Json }
      admin_pause_game: {
        Args: { p_game: string; p_paused: boolean }
        Returns: undefined
      }
      admin_person_details: { Args: { p_user: string }; Returns: Json }
      admin_player_rounds: { Args: { p_student: string }; Returns: Json }
      admin_players: { Args: Record<PropertyKey, never>; Returns: Json }
      admin_quiz_board: { Args: Record<PropertyKey, never>; Returns: Json }
      admin_read_chat: { Args: { p_chat: string }; Returns: Json }
      admin_record_consent: {
        Args: { p_student_id: string }
        Returns: undefined
      }
      admin_reject_school: {
        Args: { p_note?: string; p_school_id: string }
        Returns: undefined
      }
      admin_remove_round: {
        Args: { p_removed: boolean; p_round: string }
        Returns: undefined
      }
      admin_remove_school_admin: {
        Args: { p_school: string }
        Returns: undefined
      }
      admin_remove_teacher_invite: {
        Args: { p_email: string; p_school: string }
        Returns: undefined
      }
      admin_reply_case: {
        Args: { p_body: string; p_id: string; p_source: string }
        Returns: undefined
      }
      admin_report: {
        Args: {
          p_columns: string[]
          p_filters?: Json
          p_format?: string
          p_kind: string
        }
        Returns: Json
      }
      admin_review_mentor: {
        Args: {
          p_decision: Database["public"]["Enums"]["mentor_status"]
          p_mentor_id: string
          p_note?: string
        }
        Returns: undefined
      }
      admin_review_student: {
        Args: { p_approve: boolean; p_note?: string; p_student_id: string }
        Returns: undefined
      }
      admin_school_checks: { Args: Record<PropertyKey, never>; Returns: Json }
      admin_school_staff: { Args: Record<PropertyKey, never>; Returns: Json }
      admin_set_parent_updates_consent: {
        Args: { p_agree: boolean; p_student_id: string }
        Returns: undefined
      }
      admin_set_pending: {
        Args: { p_id: string; p_kind: string }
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
      admin_support: { Args: Record<PropertyKey, never>; Returns: Json }
      admin_team: { Args: Record<PropertyKey, never>; Returns: Json }
      admin_track_case: {
        Args: {
          p_id: string
          p_note?: string
          p_source: string
          p_status?: string
        }
        Returns: undefined
      }
      admin_withdraw_consent: {
        Args: { p_student_id: string }
        Returns: undefined
      }
      answer_link_request: {
        Args: { p_accept: boolean; p_id: string }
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
      ask_for_group: {
        Args: { p_id: string }
        Returns: Record<string, unknown>
      }
      ask_for_log: {
        Args: { p_from: string; p_reason: string; p_to: string }
        Returns: undefined
      }
      ask_shown: {
        Args: {
          a: Omit<
            Database["public"]["Tables"]["mentor_asks"]["Row"],
            Database["public"]["Tables"]["mentor_asks"]["ComputedFields"]
          >
          p_admin: boolean
        }
        Returns: Json
      }
      ask_tell_admins: {
        Args: { p_mentor: string; p_text: string }
        Returns: undefined
      }
      can_be_answered: { Args: { p_user: string }; Returns: boolean }
      cancel_admin_invite: { Args: { p_id: string }; Returns: undefined }
      cancel_assignment: { Args: { p_student: string }; Returns: undefined }
      cancel_link_request: { Args: { p_id: string }; Returns: undefined }
      cancel_ownership_offer: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      case_owner: { Args: { p_id: string; p_source: string }; Returns: string }
      case_reply_list: {
        Args: { p_concern: string; p_message: string }
        Returns: Json
      }
      chat_contacts: {
        Args: { p_group?: string; p_kind: string }
        Returns: Json
      }
      chat_groups: { Args: Record<PropertyKey, never>; Returns: Json }
      chat_list: { Args: Record<PropertyKey, never>; Returns: Json }
      chat_me: {
        Args: Record<PropertyKey, never>
        Returns: {
          id: string
          kind: string
          name: string
          school_id: string
        }[]
      }
      chat_name: { Args: { p_id: string }; Returns: string }
      chat_open: { Args: { p_chat: string }; Returns: Json }
      chat_people: {
        Args: { p_id?: string }
        Returns: {
          full_name: string
          id: string
          kind: string
          name: string
          school_id: string
        }[]
      }
      chat_report: {
        Args: { p_chat: string; p_text: string }
        Returns: undefined
      }
      chat_send: {
        Args: { p_body: string; p_chat: string; p_to: string }
        Returns: string
      }
      chat_stop: {
        Args: { p_chat: string; p_stop: boolean }
        Returns: undefined
      }
      check_mentor_request: {
        Args: { p_decision: string; p_id: string; p_note?: string }
        Returns: undefined
      }
      claim_super_admin: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      class_askers: { Args: { p_request: string }; Returns: Json }
      contact_columns: { Args: Record<PropertyKey, never>; Returns: string[] }
      dashboard_counts: {
        Args: Record<PropertyKey, never>
        Returns: {
          consent_waiting: number
          pending_mentors: number
          total_mentors: number
          total_students: number
        }[]
      }
      decide_admin_invite: {
        Args: { p_approve: boolean; p_id: string }
        Returns: undefined
      }
      decide_log_request: {
        Args: { p_approve: boolean; p_id: string; p_note?: string }
        Returns: undefined
      }
      decide_mentor_ask: {
        Args: { p_decision: string; p_id: string; p_note?: string }
        Returns: undefined
      }
      delete_progress: { Args: Record<PropertyKey, never>; Returns: number }
      duel_continue: { Args: { p_duel: string }; Returns: undefined }
      duel_end: { Args: { p_duel: string }; Returns: undefined }
      duel_invite: {
        Args: { p_duel: string; p_who: string }
        Returns: undefined
      }
      duel_join: { Args: { p_code?: string; p_duel?: string }; Returns: string }
      duel_leave: { Args: { p_duel: string }; Returns: undefined }
      duel_mine: {
        Args: { p_duel: string }
        Returns: {
          code: string | null
          created_at: string
          creator: string
          ended_at: string | null
          expires_at: string | null
          id: string
          live: boolean
          open: boolean
          opponent: string | null
          paused_until: string | null
          pauses: number
          questions: string[]
          ranked: boolean
          subject: string
        }
        SetofOptions: {
          from: "*"
          to: "play_duels"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      duel_pause: { Args: { p_duel: string }; Returns: undefined }
      duel_paused: {
        Args: {
          d: Omit<
            Database["public"]["Tables"]["play_duels"]["Row"],
            Database["public"]["Tables"]["play_duels"]["ComputedFields"]
          >
        }
        Returns: boolean
      }
      duel_rooms: { Args: Record<PropertyKey, never>; Returns: Json }
      duel_start: { Args: { p_duel: string }; Returns: undefined }
      duel_started: { Args: { p_duel: string }; Returns: boolean }
      edit_profile: {
        Args: { p: Json; p_id: string; p_kind: string }
        Returns: undefined
      }
      email_of: { Args: { p_id: string }; Returns: string }
      find_mentors: {
        Args: { p_school?: string; p_search?: string }
        Returns: {
          id: string
          name: string
          school: string
          school_id: string
          subjects: string[]
        }[]
      }
      find_schools: {
        Args: { p_search: string }
        Returns: {
          id: string
          name: string
          state: string
          town: string
        }[]
      }
      game_add_time: {
        Args: { p_code: string; p_minutes: number }
        Returns: undefined
      }
      game_close: { Args: { p_code: string }; Returns: undefined }
      game_create: { Args: { p: Json }; Returns: string }
      game_find: {
        Args: { p_code: string }
        Returns: {
          audience: string
          closes_at: string
          code: string
          created_at: string
          host_id: string | null
          host_kind: string
          host_name: string
          id: string
          minutes: number
          questions: string[]
          subject: string
          title: string
          topics: string[]
        }
        SetofOptions: {
          from: "*"
          to: "game_rooms"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      game_join: {
        Args: { p_code: string; p_name: string }
        Returns: undefined
      }
      game_list: { Args: Record<PropertyKey, never>; Returns: Json }
      game_name: { Args: { p: string }; Returns: string }
      game_remove: {
        Args: { p_code: string; p_name: string }
        Returns: undefined
      }
      game_right: { Args: { p_answers: number[] }; Returns: number }
      game_room: { Args: { p_code: string }; Returns: Json }
      game_save: {
        Args: { p_answers: number[]; p_code: string; p_done?: boolean }
        Returns: undefined
      }
      game_start: {
        Args: { p_code: string; p_extra?: number }
        Returns: undefined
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
      give_for_ask: {
        Args: { p_id: string; p_students: string[] }
        Returns: undefined
      }
      group_answer_request: {
        Args: { p_class: string; p_request: string; p_school: string }
        Returns: undefined
      }
      group_askers: {
        Args: { p_request: string; p_school: string }
        Returns: Json
      }
      group_class_board: { Args: Record<PropertyKey, never>; Returns: Json }
      group_free_students: { Args: Record<PropertyKey, never>; Returns: Json }
      group_mentor_asks: { Args: Record<PropertyKey, never>; Returns: Json }
      group_of: { Args: { p_id: string }; Returns: string }
      group_paused: { Args: Record<PropertyKey, never>; Returns: Json }
      group_quiz_board: { Args: Record<PropertyKey, never>; Returns: Json }
      group_remove_request: { Args: { p_id: string }; Returns: undefined }
      group_remove_student: { Args: { p_student: string }; Returns: undefined }
      group_set_paused: {
        Args: { p_paused: boolean; p_user: string }
        Returns: undefined
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      in_chat: {
        Args: {
          c: Omit<
            Database["public"]["Tables"]["chats"]["Row"],
            Database["public"]["Tables"]["chats"]["ComputedFields"]
          >
        }
        Returns: boolean
      }
      incoming_link_requests: {
        Args: Record<PropertyKey, never>
        Returns: {
          created_at: string
          exam_year: number
          for_mentor: boolean
          id: string
          name: string
          subjects: string[]
        }[]
      }
      invite_admin: {
        Args: { p_email: string; p_reason: string }
        Returns: undefined
      }
      is_active_mentor: { Args: { _user_id: string }; Returns: boolean }
      is_super_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      item_check: {
        Args: { p_answers: Json; p_items: string[] }
        Returns: Json
      }
      item_key: { Args: { p_id: string }; Returns: string }
      item_marked: {
        Args: {
          i: Omit<
            Database["public"]["Tables"]["play_items"]["Row"],
            Database["public"]["Tables"]["play_items"]["ComputedFields"]
          >
          p_chosen: number
        }
        Returns: Json
      }
      item_practice: {
        Args: { p_kind: string; p_subject?: string }
        Returns: Json
      }
      item_practice_ok: { Args: Record<PropertyKey, never>; Returns: undefined }
      item_shown: {
        Args: {
          i: Omit<
            Database["public"]["Tables"]["play_items"]["Row"],
            Database["public"]["Tables"]["play_items"]["ComputedFields"]
          >
        }
        Returns: Json
      }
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
      link_check_limit: { Args: Record<PropertyKey, never>; Returns: undefined }
      link_for_ask: {
        Args: { p_mentor: string; p_school: string; p_student: string }
        Returns: undefined
      }
      link_need_student: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      link_pattern: { Args: { p: string }; Returns: string }
      live_add_class_time: {
        Args: { p_id: string; p_minutes: number }
        Returns: undefined
      }
      live_add_quiz_time: {
        Args: { p_id: string; p_minutes: number }
        Returns: undefined
      }
      live_answer_quiz: {
        Args: { p_choice: number; p_id: string; p_place: number }
        Returns: undefined
      }
      live_ask_class: {
        Args: { p_id: string; p_text: string }
        Returns: undefined
      }
      live_can_run_class: {
        Args: {
          c: Omit<
            Database["public"]["Tables"]["live_classes"]["Row"],
            Database["public"]["Tables"]["live_classes"]["ComputedFields"]
          >
        }
        Returns: boolean
      }
      live_can_run_quiz: {
        Args: {
          q: Omit<
            Database["public"]["Tables"]["live_quizzes"]["Row"],
            Database["public"]["Tables"]["live_quizzes"]["ComputedFields"]
          >
        }
        Returns: boolean
      }
      live_cancel_class: { Args: { p_id: string }; Returns: undefined }
      live_check_questions: { Args: { p: Json }; Returns: Json }
      live_class_for_host: { Args: { p_id: string }; Returns: Json }
      live_close_request: { Args: { p_id: string }; Returns: undefined }
      live_find_class: {
        Args: { p_id: string }
        Returns: {
          audience: string
          by_ou: boolean
          cancelled: boolean
          created_at: string
          description: string
          host_id: string | null
          host_name: string
          id: string
          meeting_url: string
          minutes: number
          notes_url: string | null
          practice_after: boolean
          quiz_id: string | null
          recorded: boolean
          replay_url: string | null
          school_id: string | null
          starts_at: string
          subject: string
          summary: string | null
          teacher_id: string | null
          teacher_name: string
          title: string
          topic: string
        }
        SetofOptions: {
          from: "*"
          to: "live_classes"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      live_find_quiz: {
        Args: { p_id: string }
        Returns: {
          audience: string
          by_ou: boolean
          closes_at: string
          created_at: string
          feedback: string | null
          host_id: string | null
          host_name: string
          id: string
          leaderboard: boolean
          minutes: number
          opens_at: string
          questions: NonNullable<Json>
          school_id: string | null
          status: string
          subject: string
          title: string
        }
        SetofOptions: {
          from: "*"
          to: "live_quizzes"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      live_finish_class: { Args: { p: Json; p_id: string }; Returns: undefined }
      live_fix_answer: {
        Args: { p_correct: number; p_id: string; p_question: number }
        Returns: number
      }
      live_group_of: { Args: { p_item: string }; Returns: string }
      live_group_people: { Args: Record<PropertyKey, never>; Returns: Json }
      live_invited: {
        Args: {
          p_audience: string
          p_by_ou: boolean
          p_ends: string
          p_host: string
          p_item: string
          p_subject: string
        }
        Returns: {
          preferred_name: string
          student_id: string
        }[]
      }
      live_is_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      live_is_student: { Args: Record<PropertyKey, never>; Returns: boolean }
      live_join_class: { Args: { p_id: string }; Returns: string }
      live_list_classes: { Args: Record<PropertyKey, never>; Returns: Json }
      live_list_notices: { Args: Record<PropertyKey, never>; Returns: Json }
      live_list_quizzes: { Args: Record<PropertyKey, never>; Returns: Json }
      live_list_reports: { Args: { p_quiz?: string }; Returns: Json }
      live_list_requests: { Args: Record<PropertyKey, never>; Returns: Json }
      live_mark_attendance: {
        Args: { p_attended: boolean; p_id: string; p_student: string }
        Returns: undefined
      }
      live_mentee_progress: { Args: Record<PropertyKey, never>; Returns: Json }
      live_need_host: { Args: Record<PropertyKey, never>; Returns: undefined }
      live_need_student: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      live_notify: {
        Args: { p_body: string; p_link: string; p_users: string[] }
        Returns: undefined
      }
      live_paper: {
        Args: {
          a: Omit<
            Database["public"]["Tables"]["live_quiz_attempts"]["Row"],
            Database["public"]["Tables"]["live_quiz_attempts"]["ComputedFields"]
          >
          q: Omit<
            Database["public"]["Tables"]["live_quizzes"]["Row"],
            Database["public"]["Tables"]["live_quizzes"]["ComputedFields"]
          >
        }
        Returns: Json
      }
      live_people: { Args: Record<PropertyKey, never>; Returns: Json }
      live_quiz_feedback: {
        Args: { p_id: string; p_student: string; p_text: string }
        Returns: undefined
      }
      live_quiz_for_host: { Args: { p_id: string }; Returns: Json }
      live_quiz_result: { Args: { p_id: string }; Returns: Json }
      live_quiz_score: {
        Args: { p_answers: Json; p_paper: Json; p_questions: Json }
        Returns: number
      }
      live_quiz_standing: { Args: { p_id: string }; Returns: Json }
      live_quiz_time: { Args: { p_id: string }; Returns: number }
      live_rate_class: {
        Args: { p_id: string; p_stars: number; p_understood: string }
        Returns: undefined
      }
      live_read_notice: { Args: { p_id: string }; Returns: undefined }
      live_read_notices: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      live_report: { Args: { p: Json }; Returns: undefined }
      live_request_class: {
        Args: { p_subject: string; p_topic: string }
        Returns: undefined
      }
      live_resolve_report: { Args: { p_id: string }; Returns: undefined }
      live_save_class: {
        Args: { p: Json; p_id: string; p_weeks?: number }
        Returns: string
      }
      live_save_quiz: { Args: { p: Json; p_id: string }; Returns: string }
      live_set_attendance: {
        Args: { p_id: string; p_status: string; p_student: string }
        Returns: undefined
      }
      live_set_invites: {
        Args: { p: Json; p_by_ou: boolean; p_host: string; p_item: string }
        Returns: undefined
      }
      live_set_quiz_status: {
        Args: { p_id: string; p_status: string }
        Returns: undefined
      }
      live_start_quiz: {
        Args: { p_extra?: number; p_id: string; p_nickname?: string }
        Returns: Json
      }
      live_submit_quiz: { Args: { p_id: string }; Returns: undefined }
      live_text: {
        Args: { p: Json; p_high: number; p_key: string; p_low: number }
        Returns: string
      }
      live_wat: { Args: { p_at: string }; Returns: string }
      live_web_link: { Args: { p: Json; p_key: string }; Returns: string }
      load_progress: { Args: Record<PropertyKey, never>; Returns: Json }
      log_label: { Args: { p_id: string }; Returns: string }
      log_request_lines: {
        Args: { p_before?: number; p_id: string }
        Returns: Json
      }
      log_requests_list: { Args: Record<PropertyKey, never>; Returns: Json }
      may_chat: { Args: { p_a: string; p_b: string }; Returns: boolean }
      may_claim: { Args: Record<PropertyKey, never>; Returns: boolean }
      mentor_ask_cancel: { Args: { p_id: string }; Returns: undefined }
      mentor_ask_places: { Args: { p: Json }; Returns: undefined }
      mentor_ask_student: {
        Args: { p_note?: string; p_who: string }
        Returns: undefined
      }
      mentor_cards: { Args: { p_ids: string[] }; Returns: Json }
      mentor_plans: {
        Args: Record<PropertyKey, never>
        Returns: {
          days_left: number
          done: number
          student_id: string
          total: number
          updated_at: string
          week: number
          week_done: number
          week_total: number
          weeks: number
        }[]
      }
      mentor_requests: { Args: Record<PropertyKey, never>; Returns: Json }
      mentor_school: { Args: { p_mentor: string }; Returns: string }
      mentor_student_plan: { Args: { p_student: string }; Returns: Json }
      mistake_finish: {
        Args: { p_answers: Json; p_round: string }
        Returns: Json
      }
      mistake_paper: {
        Args: { p_round: string; p_student: string }
        Returns: Json
      }
      mistake_start: { Args: { p_subject: string }; Returns: Json }
      mistake_subjects: { Args: Record<PropertyKey, never>; Returns: string[] }
      my_chat_group: { Args: Record<PropertyKey, never>; Returns: string }
      my_link_requests: {
        Args: Record<PropertyKey, never>
        Returns: {
          created_at: string
          id: string
          kind: string
          name: string
          note: string
          stage: string
          status: string
        }[]
      }
      my_logo_school: { Args: Record<PropertyKey, never>; Returns: string }
      my_main_school: { Args: Record<PropertyKey, never>; Returns: string }
      my_mentor_asks: { Args: Record<PropertyKey, never>; Returns: Json }
      my_messages: { Args: Record<PropertyKey, never>; Returns: Json }
      my_open_school: { Args: Record<PropertyKey, never>; Returns: string }
      my_person_details: { Args: Record<PropertyKey, never>; Returns: Json }
      my_picture: { Args: Record<PropertyKey, never>; Returns: Json }
      my_school_admin_invite: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      my_school_invites: {
        Args: Record<PropertyKey, never>
        Returns: {
          full_name: string
          school_id: string
          school_name: string
          subjects: string[]
        }[]
      }
      my_school_owner: { Args: Record<PropertyKey, never>; Returns: string }
      need_admin: { Args: { p_super: boolean }; Returns: undefined }
      new_mentor_code: { Args: Record<PropertyKey, never>; Returns: string }
      new_school_code: { Args: { p_prefix: string }; Returns: string }
      person_label: { Args: { p_id: string }; Returns: string }
      play_add_team: {
        Args: {
          p_avatar: string
          p_colour: string
          p_first: string
          p_number: number
          p_second: string
        }
        Returns: string
      }
      play_attempts: {
        Args: { p_game: string; p_student: string }
        Returns: number
      }
      play_begin: {
        Args: {
          p_competition: string
          p_duel: string
          p_game: string
          p_orders: Json
          p_questions: string[]
          p_ranked: boolean
          p_seconds: number
          p_student: string
          p_subject: string
        }
        Returns: string
      }
      play_board: { Args: { p_board: string; p_week: boolean }; Returns: Json }
      play_can: { Args: { p_student: string }; Returns: boolean }
      play_check: {
        Args: { p_game: string; p_student: string }
        Returns: undefined
      }
      play_close_competition: {
        Args: { p_closes: string; p_id: string }
        Returns: undefined
      }
      play_competition: { Args: { p_id: string }; Returns: Json }
      play_competition_items: { Args: { p_id: string }; Returns: string[] }
      play_competitions: { Args: Record<PropertyKey, never>; Returns: Json }
      play_day: { Args: Record<PropertyKey, never>; Returns: string }
      play_drop_member: { Args: { p_student: string }; Returns: string }
      play_duel: { Args: { p_id: string }; Returns: Json }
      play_duel_for: {
        Args: { p_duel: string; p_student: string }
        Returns: Json
      }
      play_fill_competition: {
        Args: { p_id: string; p_questions: string[] }
        Returns: undefined
      }
      play_find_duel: {
        Args: { p_ranked: boolean; p_student: string; p_subject: string }
        Returns: Json
      }
      play_finish: {
        Args: {
          p_answers: Json
          p_right: boolean[]
          p_round: string
          p_student: string
        }
        Returns: undefined
      }
      play_goal: { Args: { p_team: string }; Returns: number }
      play_invited: {
        Args: {
          c: Omit<
            Database["public"]["Tables"]["play_competitions"]["Row"],
            Database["public"]["Tables"]["play_competitions"]["ComputedFields"]
          >
        }
        Returns: {
          preferred_name: string
          student_id: string
        }[]
      }
      play_is_staff: { Args: Record<PropertyKey, never>; Returns: boolean }
      play_items_for: { Args: { p_keys: string[] }; Returns: Json }
      play_join_duel: {
        Args: { p_duel: string; p_orders: Json; p_student: string }
        Returns: string
      }
      play_join_team: { Args: { p_code: string }; Returns: string }
      play_leave_team: { Args: Record<PropertyKey, never>; Returns: undefined }
      play_look_team: { Args: { p_code: string }; Returns: Json }
      play_make_team: {
        Args: {
          p_avatar: string
          p_colour: string
          p_first: string
          p_number: number
          p_second: string
        }
        Returns: string
      }
      play_me: { Args: Record<PropertyKey, never>; Returns: Json }
      play_my_campus: { Args: Record<PropertyKey, never>; Returns: Json }
      play_my_duels: { Args: Record<PropertyKey, never>; Returns: Json }
      play_my_team: { Args: Record<PropertyKey, never>; Returns: Json }
      play_need_player: { Args: Record<PropertyKey, never>; Returns: undefined }
      play_new_competition: { Args: { p: Json }; Returns: string }
      play_next_place: {
        Args: { p_student: string; p_subject: string }
        Returns: string
      }
      play_odd: {
        Args: {
          r: Omit<
            Database["public"]["Tables"]["play_rounds"]["Row"],
            Database["public"]["Tables"]["play_rounds"]["ComputedFields"]
          >
        }
        Returns: boolean
      }
      play_open_duel: {
        Args: {
          p_questions: string[]
          p_ranked: boolean
          p_student: string
          p_subject: string
        }
        Returns: string
      }
      play_orders: { Args: { p_count: number }; Returns: Json }
      play_pick_items: { Args: { p_subject: string }; Returns: string[] }
      play_places: {
        Args: Record<PropertyKey, never>
        Returns: {
          at: number
          count: number
          minutes: number
          pass: number
          place: string
          whole: boolean
        }[]
      }
      play_quest_done: { Args: { p_team: string }; Returns: undefined }
      play_real: { Args: { p_student: string }; Returns: string }
      play_recent: { Args: { p_student: string }; Returns: string[] }
      play_round: {
        Args: { p_round: string; p_student: string }
        Returns: Json
      }
      play_running: {
        Args: {
          p_competition: string
          p_duel: string
          p_game: string
          p_student: string
          p_subject: string
        }
        Returns: Json
      }
      play_runs: {
        Args: {
          c: Omit<
            Database["public"]["Tables"]["play_competitions"]["Row"],
            Database["public"]["Tables"]["play_competitions"]["ComputedFields"]
          >
        }
        Returns: boolean
      }
      play_set_profile: {
        Args: {
          p_avatar: string
          p_colour: string
          p_first: string
          p_number: number
          p_second: string
        }
        Returns: undefined
      }
      play_staff_make_team: {
        Args: {
          p_avatar: string
          p_colour: string
          p_first: string
          p_number: number
          p_second: string
          p_students: string[]
        }
        Returns: Json
      }
      play_staff_remove: { Args: { p_student: string }; Returns: undefined }
      play_staff_teams: { Args: Record<PropertyKey, never>; Returns: Json }
      play_start_best: {
        Args: {
          p_orders: Json
          p_questions: string[]
          p_student: string
          p_subject: string
        }
        Returns: string
      }
      play_start_campus: {
        Args: {
          p_orders: Json
          p_place: string
          p_questions: string[]
          p_student: string
          p_subject: string
          p_topic: string
        }
        Returns: string
      }
      play_start_competition: {
        Args: { p_competition: string; p_orders: Json; p_student: string }
        Returns: string
      }
      play_start_duel: {
        Args: {
          p_open: boolean
          p_orders: Json
          p_questions: string[]
          p_ranked: boolean
          p_student: string
          p_subject: string
        }
        Returns: string
      }
      play_start_quest: {
        Args: {
          p_orders: Json
          p_questions: string[]
          p_student: string
          p_subject: string
        }
        Returns: string
      }
      play_taken_numbers: {
        Args: { p_first: string; p_second: string }
        Returns: number[]
      }
      play_team_board: { Args: { p_week: boolean }; Returns: Json }
      play_team_right: { Args: { p_team: string }; Returns: number }
      play_team_shown: {
        Args: { p_staff: boolean; p_team: string }
        Returns: Json
      }
      play_today: { Args: Record<PropertyKey, never>; Returns: string }
      play_unlock: {
        Args: {
          p_correct: number
          p_place: string
          p_round: string
          p_student: string
          p_subject: string
          p_topic: string
        }
        Returns: undefined
      }
      play_week: { Args: Record<PropertyKey, never>; Returns: string }
      play_week_quests: { Args: { p_student: string }; Returns: number }
      play_words: { Args: { p_kind: string }; Returns: string[] }
      profile_editor: {
        Args: { p_id: string; p_kind: string }
        Returns: string
      }
      profile_to_edit: { Args: { p_id: string; p_kind: string }; Returns: Json }
      programme_results: {
        Args: { p_filters?: Json; p_format?: string; p_public?: boolean }
        Returns: Json
      }
      queue_mentor_assignment: {
        Args: { p_mentor: string; p_student: string }
        Returns: undefined
      }
      read_my_messages: { Args: Record<PropertyKey, never>; Returns: undefined }
      register_checked_school: { Args: { p: Json }; Returns: undefined }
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
      reply_to_case: {
        Args: { p_body: string; p_id: string; p_source: string }
        Returns: undefined
      }
      report_columns: { Args: { p_kind: string }; Returns: string[] }
      report_rows: {
        Args: { p_filters: Json; p_kind: string }
        Returns: Json[]
      }
      request_checker: {
        Args: Record<PropertyKey, never>
        Returns: Record<string, unknown>
      }
      request_class_for_group: {
        Args: { p_subject: string; p_topic: string }
        Returns: undefined
      }
      request_mentor: { Args: { p_mentor: string }; Returns: undefined }
      request_school: { Args: { p_school: string }; Returns: undefined }
      save_follow_up: { Args: { p: Json }; Returns: string }
      save_my_details: { Args: { p: Json }; Returns: undefined }
      save_outcome: { Args: { p: Json; p_student: string }; Returns: undefined }
      save_progress: {
        Args: { p_data: Json; p_version: number }
        Returns: number
      }
      school_add_teachers: { Args: { p_teachers: Json }; Returns: number }
      school_admin_ids: { Args: { p_school: string }; Returns: string[] }
      school_admin_team: { Args: Record<PropertyKey, never>; Returns: Json }
      school_assign_student: {
        Args: { p_mentor_id?: string; p_student_id: string }
        Returns: undefined
      }
      school_chats: { Args: Record<PropertyKey, never>; Returns: Json }
      school_invite_admin: { Args: { p_email: string }; Returns: undefined }
      school_is_open: { Args: { p_owner: string }; Returns: boolean }
      school_list_invites: {
        Args: Record<PropertyKey, never>
        Returns: {
          email: string
          full_name: string
          subjects: string[]
        }[]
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
      school_may_read: {
        Args: {
          c: Omit<
            Database["public"]["Tables"]["chats"]["Row"],
            Database["public"]["Tables"]["chats"]["ComputedFields"]
          >
        }
        Returns: boolean
      }
      school_new_code: { Args: { p_kind: string }; Returns: string }
      school_numbers: { Args: Record<PropertyKey, never>; Returns: Json }
      school_read_chat: { Args: { p_chat: string }; Returns: Json }
      school_remove_admin: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      school_remove_invite: { Args: { p_email: string }; Returns: undefined }
      school_review_teacher: {
        Args: {
          p_decision: Database["public"]["Enums"]["school_teacher_status"]
          p_mentor_id: string
        }
        Returns: undefined
      }
      set_admin_name: { Args: { p_name: string }; Returns: undefined }
      set_class_link: {
        Args: { p_id: string; p_url: string }
        Returns: undefined
      }
      set_class_quiz: {
        Args: { p_id: string; p_quiz: string }
        Returns: undefined
      }
      set_follow_up: {
        Args: { p_id: string; p_note?: string; p_resolved: boolean }
        Returns: undefined
      }
      set_my_parent_updates: { Args: { p_agree: boolean }; Returns: undefined }
      set_my_picture: { Args: { p_image: string }; Returns: undefined }
      start_mentoring: {
        Args: {
          p_adult: boolean
          p_bio: string
          p_conduct: boolean
          p_full_name: string
          p_subjects: string[]
        }
        Returns: undefined
      }
      story_permission_ok: { Args: { _story_id: string }; Returns: boolean }
      student_activity: {
        Args: { p_from?: string; p_to?: string }
        Returns: {
          absent: number
          drop_from: number
          drop_kind: string
          drop_to: number
          excused: number
          first_score: number
          invited: number
          last_active: string
          latest_score: number
          present: number
          quiz_average: number
          quizzes: number
          quizzes_missed: number
          quizzes_taken: number
          sessions_done: number
          sessions_total: number
          student_id: string
          tests: number
          unmarked: number
        }[]
      }
      student_is_approved: { Args: { p_id: string }; Returns: boolean }
      submit_independent_application: { Args: { p: Json }; Returns: undefined }
      submit_mentor_application: { Args: { p: Json }; Returns: undefined }
      submit_report: {
        Args: {
          p_email?: string
          p_message: string
          p_type: Database["public"]["Enums"]["report_type"]
        }
        Returns: string
      }
      submit_report_with_pictures: {
        Args: {
          p_email?: string
          p_message: string
          p_pictures: string[]
          p_type: Database["public"]["Enums"]["report_type"]
        }
        Returns: string
      }
      super_decide_item: {
        Args: { p_id: string; p_status: string }
        Returns: undefined
      }
      super_export_students: { Args: Record<PropertyKey, never>; Returns: Json }
      super_items: { Args: Record<PropertyKey, never>; Returns: Json }
      super_offer_ownership: {
        Args: { p_email: string; p_user: string }
        Returns: undefined
      }
      super_remove_admin: { Args: { p_user: string }; Returns: undefined }
      super_save_item: { Args: { p: Json; p_id: string }; Returns: string }
      teaser_answer: {
        Args: { p_choice: number; p_item: string }
        Returns: undefined
      }
      teaser_pick: { Args: Record<PropertyKey, never>; Returns: string }
      teaser_today: { Args: Record<PropertyKey, never>; Returns: Json }
      tell_new_link: {
        Args: { p_mentor: string; p_student: string }
        Returns: undefined
      }
      two_factor_ok: { Args: Record<PropertyKey, never>; Returns: boolean }
      verified_email: { Args: Record<PropertyKey, never>; Returns: string }
      waiting_for_mentor: { Args: Record<PropertyKey, never>; Returns: Json }
      withdraw_my_story: { Args: { p_story_id: string }; Returns: undefined }
      word_count: { Args: { p: string }; Returns: number }
      write_log: {
        Args: {
          p_action: string
          p_details?: Json
          p_groups?: string[]
          p_label?: string
          p_target?: string
        }
        Returns: undefined
      }
      write_person_details: {
        Args: { p: Json; p_user: string }
        Returns: undefined
      }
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
