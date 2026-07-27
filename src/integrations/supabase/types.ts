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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      clinics: {
        Row: {
          created_at: string
          id: string
          name: string
          plan_tier: string
          subscription_status: string
          trial_ends_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          name: string
          plan_tier?: string
          subscription_status?: string
          trial_ends_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          plan_tier?: string
          subscription_status?: string
          trial_ends_at?: string
        }
        Relationships: []
      }
      clinic_members: {
        Row: {
          clinic_id: string
          created_at: string
          id: string
          is_active: boolean
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          clinic_id: string
          created_at?: string
          id?: string
          is_active?: boolean
          role?: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          clinic_id?: string
          created_at?: string
          id?: string
          is_active?: boolean
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "clinic_members_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "clinic_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "dentists"
            referencedColumns: ["id"]
          }
        ]
      }
      dentists: {
        Row: {
          created_at: string
          email: string
          full_name: string
          id: string
          is_active: boolean
          role: Database["public"]["Enums"]["app_role"]
        }
        Insert: {
          created_at?: string
          email: string
          full_name: string
          id: string
          is_active?: boolean
          role?: Database["public"]["Enums"]["app_role"]
        }
        Update: {
          created_at?: string
          email?: string
          full_name?: string
          id?: string
          is_active?: boolean
          role?: Database["public"]["Enums"]["app_role"]
        }
        Relationships: []
      }
      patients: {
        Row: {
          clinic_id: string | null
          created_at: string
          dentist_id: string
          dob: string | null
          full_name: string
          id: string
          is_archived: boolean
          medical_alerts: string | null
          phone: string | null
          referral_source: string | null
          sex: string | null
        }
        Insert: {
          clinic_id?: string | null
          created_at?: string
          dentist_id: string
          dob?: string | null
          full_name: string
          id?: string
          is_archived?: boolean
          medical_alerts?: string | null
          phone?: string | null
          referral_source?: string | null
          sex?: string | null
        }
        Update: {
          clinic_id?: string | null
          created_at?: string
          dentist_id?: string
          dob?: string | null
          full_name?: string
          id?: string
          is_archived?: boolean
          medical_alerts?: string | null
          phone?: string | null
          referral_source?: string | null
          sex?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "patients_dentist_id_fkey"
            columns: ["dentist_id"]
            isOneToOne: false
            referencedRelation: "dentists"
            referencedColumns: ["id"]
          },
        ]
      }
      teeth: {
        Row: {
          condition: string
          fdi_number: number
          id: string
          mobility_grade: number | null
          patient_id: string
          severity: number
          shade: string | null
          surfaces_affected: string[]
          updated_at: string
        }
        Insert: {
          condition?: string
          fdi_number: number
          id?: string
          mobility_grade?: number | null
          patient_id: string
          severity?: number
          shade?: string | null
          surfaces_affected?: string[]
          updated_at?: string
        }
        Update: {
          condition?: string
          fdi_number?: number
          id?: string
          mobility_grade?: number | null
          patient_id?: string
          severity?: number
          shade?: string | null
          surfaces_affected?: string[]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "teeth_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      tooth_notes: {
        Row: {
          author_id: string
          content: string
          created_at: string
          id: string
          tooth_id: string
          visit_id: string | null
        }
        Insert: {
          author_id: string
          content: string
          created_at?: string
          id?: string
          tooth_id: string
          visit_id?: string | null
        }
        Update: {
          author_id?: string
          content?: string
          created_at?: string
          id?: string
          tooth_id?: string
          visit_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tooth_notes_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "dentists"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tooth_notes_tooth_id_fkey"
            columns: ["tooth_id"]
            isOneToOne: false
            referencedRelation: "teeth"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tooth_notes_visit_id_fkey"
            columns: ["visit_id"]
            isOneToOne: false
            referencedRelation: "visits"
            referencedColumns: ["id"]
          },
        ]
      }
      tooth_condition_history: {
        Row: {
          changed_at: string
          changed_by: string
          condition: string | null
          id: string
          severity: number | null
          shade: string | null
          surfaces_affected: string[] | null
          mobility_grade: number | null
          tooth_id: string
          visit_id: string
        }
        Insert: {
          changed_at?: string
          changed_by: string
          condition?: string | null
          id?: string
          severity?: number | null
          shade?: string | null
          surfaces_affected?: string[] | null
          mobility_grade?: number | null
          tooth_id: string
          visit_id: string
        }
        Update: {
          changed_at?: string
          changed_by?: string
          condition?: string | null
          id?: string
          severity?: number | null
          shade?: string | null
          surfaces_affected?: string[] | null
          mobility_grade?: number | null
          tooth_id?: string
          visit_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tooth_condition_history_changed_by_fkey"
            columns: ["changed_by"]
            isOneToOne: false
            referencedRelation: "dentists"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tooth_condition_history_tooth_id_fkey"
            columns: ["tooth_id"]
            isOneToOne: false
            referencedRelation: "teeth"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tooth_condition_history_visit_id_fkey"
            columns: ["visit_id"]
            isOneToOne: false
            referencedRelation: "visits"
            referencedColumns: ["id"]
          },
        ]
      }
      treatments: {
        Row: {
          created_at: string
          id: string
          status: string
          tooth_id: string
          type: string
          updated_at: string
          visit_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          status?: string
          tooth_id: string
          type: string
          updated_at?: string
          visit_id: string
        }
        Update: {
          created_at?: string
          id?: string
          status?: string
          tooth_id?: string
          type?: string
          updated_at?: string
          visit_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "treatments_tooth_id_fkey"
            columns: ["tooth_id"]
            isOneToOne: false
            referencedRelation: "teeth"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "treatments_visit_id_fkey"
            columns: ["visit_id"]
            isOneToOne: false
            referencedRelation: "visits"
            referencedColumns: ["id"]
          },
        ]
      }
      visits: {
        Row: {
          chief_complaint: string | null
          closed_at: string | null
          dentist_id: string
          id: string
          opened_at: string
          patient_id: string
          status: string
        }
        Insert: {
          chief_complaint?: string | null
          closed_at?: string | null
          dentist_id: string
          id?: string
          opened_at?: string
          patient_id: string
          status?: string
        }
        Update: {
          chief_complaint?: string | null
          closed_at?: string | null
          dentist_id?: string
          id?: string
          opened_at?: string
          patient_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "visits_dentist_id_fkey"
            columns: ["dentist_id"]
            isOneToOne: false
            referencedRelation: "dentists"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "visits_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      documents: {
        Row: {
          id: string
          patient_id: string
          tooth_id: string | null
          uploaded_by: string
          file_path: string
          file_name: string
          mime_type: string
          created_at: string
        }
        Insert: {
          id?: string
          patient_id: string
          tooth_id?: string | null
          uploaded_by: string
          file_path: string
          file_name: string
          mime_type: string
          created_at?: string
        }
        Update: {
          id?: string
          patient_id?: string
          tooth_id?: string | null
          uploaded_by?: string
          file_path?: string
          file_name?: string
          mime_type?: string
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "documents_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documents_tooth_id_fkey"
            columns: ["tooth_id"]
            isOneToOne: false
            referencedRelation: "teeth"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documents_uploaded_by_fkey"
            columns: ["uploaded_by"]
            isOneToOne: false
            referencedRelation: "dentists"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_logs: {
        Row: {
          id: string
          actor_id: string | null
          action: string
          entity_type: string
          entity_id: string
          metadata: Json | null
          created_at: string
        }
        Insert: {
          id?: string
          actor_id?: string | null
          action: string
          entity_type: string
          entity_id: string
          metadata?: Json | null
          created_at?: string
        }
        Update: {
          id?: string
          actor_id?: string | null
          action?: string
          entity_type?: string
          entity_id?: string
          metadata?: Json | null
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "audit_logs_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "dentists"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      condition_stats: {
        Row: {
          condition: string
          count: number
        }
        Insert: {
          condition?: string
          count?: number
        }
        Update: {
          condition?: string
          count?: number
        }
        Relationships: []
      }
    }
    Functions: {
      current_role: {
        Args: never
        Returns: Database["public"]["Enums"]["app_role"]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
    }
    Enums: {
      app_role: "admin" | "dentist" | "assistant"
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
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
      app_role: ["admin", "dentist", "assistant"],
    },
  },
} as const
