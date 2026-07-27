export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  public: {
    Tables: {
      dentists: {
        Row: {
          id: string
          email: string
          full_name: string
          role: AppRole
          is_active: boolean
          created_at: string
        }
        Insert: {
          id: string
          email: string
          full_name: string
          role?: AppRole
          is_active?: boolean
          created_at?: string
        }
        Update: {
          id?: string
          email?: string
          full_name?: string
          role?: AppRole
          is_active?: boolean
          created_at?: string
        }
        Relationships: []
      }
      patients: {
        Row: {
          id: string
          full_name: string
          phone: string | null
          dob: string | null
          sex: string | null
          medical_alerts: string | null
          referral_source: string | null
          dentist_id: string
          is_archived: boolean
          created_at: string
          clinic_id: string | null
          insurance_provider: string | null
          insurance_member_id: string | null
          insurance_group_number: string | null
        }
        Insert: {
          id?: string
          full_name: string
          phone?: string | null
          dob?: string | null
          sex?: string | null
          medical_alerts?: string | null
          referral_source?: string | null
          dentist_id: string
          is_archived?: boolean
          created_at?: string
          clinic_id?: string | null
          insurance_provider?: string | null
          insurance_member_id?: string | null
          insurance_group_number?: string | null
        }
        Update: {
          id?: string
          full_name?: string
          phone?: string | null
          dob?: string | null
          sex?: string | null
          medical_alerts?: string | null
          referral_source?: string | null
          dentist_id?: string
          is_archived?: boolean
          created_at?: string
          clinic_id?: string | null
          insurance_provider?: string | null
          insurance_member_id?: string | null
          insurance_group_number?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "patients_dentist_id_fkey"
            columns: ["dentist_id"]
            referencedRelation: "dentists"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "patients_clinic_id_fkey"
            columns: ["clinic_id"]
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          }
        ]
      }
      teeth: {
        Row: {
          id: string
          patient_id: string
          fdi_number: number
          condition: string
          severity: number
          surfaces_affected: string[]
          mobility_grade: number | null
          updated_at: string
        }
        Insert: {
          id?: string
          patient_id: string
          fdi_number: number
          condition?: string
          severity?: number
          surfaces_affected?: string[]
          mobility_grade?: number | null
          updated_at?: string
        }
        Update: {
          id?: string
          patient_id?: string
          fdi_number?: number
          condition?: string
          severity?: number
          surfaces_affected?: string[]
          mobility_grade?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "teeth_patient_id_fkey"
            columns: ["patient_id"]
            referencedRelation: "patients"
            referencedColumns: ["id"]
          }
        ]
      }
      visits: {
        Row: {
          id: string
          patient_id: string
          dentist_id: string
          chief_complaint: string | null
          status: string
          opened_at: string
          closed_at: string | null
          clinic_id: string | null
        }
        Insert: {
          id?: string
          patient_id: string
          dentist_id: string
          chief_complaint?: string | null
          status?: string
          opened_at?: string
          closed_at?: string | null
          clinic_id?: string | null
        }
        Update: {
          id?: string
          patient_id?: string
          dentist_id?: string
          chief_complaint?: string | null
          status?: string
          opened_at?: string
          closed_at?: string | null
          clinic_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "visits_patient_id_fkey"
            columns: ["patient_id"]
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "visits_dentist_id_fkey"
            columns: ["dentist_id"]
            referencedRelation: "dentists"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "visits_clinic_id_fkey"
            columns: ["clinic_id"]
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          }
        ]
      }
      treatments: {
        Row: {
          id: string
          tooth_id: string
          visit_id: string
          type: string
          status: string
          created_at: string
          updated_at: string
          cdt_code_id: string | null
        }
        Insert: {
          id?: string
          tooth_id: string
          visit_id: string
          type: string
          status?: string
          created_at?: string
          updated_at?: string
          cdt_code_id?: string | null
        }
        Update: {
          id?: string
          tooth_id?: string
          visit_id?: string
          type?: string
          status?: string
          created_at?: string
          updated_at?: string
          cdt_code_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "treatments_tooth_id_fkey"
            columns: ["tooth_id"]
            referencedRelation: "teeth"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "treatments_visit_id_fkey"
            columns: ["visit_id"]
            referencedRelation: "visits"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "treatments_cdt_code_id_fkey"
            columns: ["cdt_code_id"]
            referencedRelation: "cdt_codes"
            referencedColumns: ["id"]
          }
        ]
      }
      tooth_notes: {
        Row: {
          id: string
          tooth_id: string
          visit_id: string | null
          author_id: string
          content: string
          created_at: string
        }
        Insert: {
          id?: string
          tooth_id: string
          visit_id?: string | null
          author_id: string
          content: string
          created_at?: string
        }
        Update: {
          id?: string
          tooth_id?: string
          visit_id?: string | null
          author_id?: string
          content?: string
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tooth_notes_tooth_id_fkey"
            columns: ["tooth_id"]
            referencedRelation: "teeth"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tooth_notes_visit_id_fkey"
            columns: ["visit_id"]
            referencedRelation: "visits"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tooth_notes_author_id_fkey"
            columns: ["author_id"]
            referencedRelation: "dentists"
            referencedColumns: ["id"]
          }
        ]
      }
      tooth_condition_history: {
        Row: {
          id: string
          tooth_id: string
          visit_id: string
          changed_by: string
          condition: string | null
          severity: number | null
          shade: string | null
          surfaces_affected: string[] | null
          mobility_grade: number | null
          changed_at: string
        }
        Insert: {
          id?: string
          tooth_id: string
          visit_id: string
          changed_by: string
          condition?: string | null
          severity?: number | null
          shade?: string | null
          surfaces_affected?: string[] | null
          mobility_grade?: number | null
          changed_at?: string
        }
        Update: {
          id?: string
          tooth_id?: string
          visit_id?: string
          changed_by?: string
          condition?: string | null
          severity?: number | null
          shade?: string | null
          surfaces_affected?: string[] | null
          mobility_grade?: number | null
          changed_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tooth_condition_history_tooth_id_fkey"
            columns: ["tooth_id"]
            referencedRelation: "teeth"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tooth_condition_history_visit_id_fkey"
            columns: ["visit_id"]
            referencedRelation: "visits"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tooth_condition_history_changed_by_fkey"
            columns: ["changed_by"]
            referencedRelation: "dentists"
            referencedColumns: ["id"]
          }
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
          clinic_id: string | null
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
          clinic_id?: string | null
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
          clinic_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "documents_patient_id_fkey"
            columns: ["patient_id"]
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documents_tooth_id_fkey"
            columns: ["tooth_id"]
            referencedRelation: "teeth"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documents_uploaded_by_fkey"
            columns: ["uploaded_by"]
            referencedRelation: "dentists"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documents_clinic_id_fkey"
            columns: ["clinic_id"]
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          }
        ]
      }
      audit_logs: {
        Row: {
          id: string
          actor_id: string | null
          action: string
          entity_type: string
          entity_id: string
          metadata: Json
          created_at: string
          clinic_id: string | null
        }
        Insert: {
          id?: string
          actor_id?: string | null
          action: string
          entity_type: string
          entity_id: string
          metadata?: Json
          created_at?: string
          clinic_id?: string | null
        }
        Update: {
          id?: string
          actor_id?: string | null
          action?: string
          entity_type?: string
          entity_id?: string
          metadata?: Json
          created_at?: string
          clinic_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "audit_logs_actor_id_fkey"
            columns: ["actor_id"]
            referencedRelation: "dentists"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "audit_logs_clinic_id_fkey"
            columns: ["clinic_id"]
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          }
        ]
      }
      clinics: {
        Row: {
          id: string
          name: string
          plan_tier: string
          subscription_status: string
          trial_ends_at: string
          created_at: string
          stripe_customer_id: string | null
          stripe_subscription_id: string | null
          seat_limit: number
        }
        Insert: {
          id?: string
          name: string
          plan_tier?: string
          subscription_status?: string
          trial_ends_at?: string
          created_at?: string
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          seat_limit?: number
        }
        Update: {
          id?: string
          name?: string
          plan_tier?: string
          subscription_status?: string
          trial_ends_at?: string
          created_at?: string
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          seat_limit?: number
        }
        Relationships: []
      }
      clinic_members: {
        Row: {
          id: string
          clinic_id: string
          user_id: string
          role: AppRole
          is_active: boolean
          created_at: string
        }
        Insert: {
          id?: string
          clinic_id: string
          user_id: string
          role?: AppRole
          is_active?: boolean
          created_at?: string
        }
        Update: {
          id?: string
          clinic_id?: string
          user_id?: string
          role?: AppRole
          is_active?: boolean
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "clinic_members_clinic_id_fkey"
            columns: ["clinic_id"]
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "clinic_members_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "dentists"
            referencedColumns: ["id"]
          }
        ]
      }
      clinic_invites: {
        Row: {
          id: string
          clinic_id: string
          email: string
          role: AppRole
          token: string
          expires_at: string
          created_by: string
          created_at: string
        }
        Insert: {
          id?: string
          clinic_id: string
          email: string
          role?: AppRole
          token?: string
          expires_at?: string
          created_by: string
          created_at?: string
        }
        Update: {
          id?: string
          clinic_id?: string
          email?: string
          role?: AppRole
          token?: string
          expires_at?: string
          created_by?: string
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "clinic_invites_clinic_id_fkey"
            columns: ["clinic_id"]
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "clinic_invites_created_by_fkey"
            columns: ["created_by"]
            referencedRelation: "dentists"
            referencedColumns: ["id"]
          }
        ]
      }
      perio_charts: {
        Row: {
          id: string
          patient_id: string
          visit_id: string
          tooth_id: string
          fdi_number: number
          probing_depths: number[]
          bleeding_on_probing: boolean[]
          recorded_by: string
          created_at: string
        }
        Insert: {
          id?: string
          patient_id: string
          visit_id: string
          tooth_id: string
          fdi_number: number
          probing_depths?: number[]
          bleeding_on_probing?: boolean[]
          recorded_by: string
          created_at?: string
        }
        Update: {
          id?: string
          patient_id?: string
          visit_id?: string
          tooth_id?: string
          fdi_number?: number
          probing_depths?: number[]
          bleeding_on_probing?: boolean[]
          recorded_by?: string
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "perio_charts_patient_id_fkey"
            columns: ["patient_id"]
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "perio_charts_visit_id_fkey"
            columns: ["visit_id"]
            referencedRelation: "visits"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "perio_charts_tooth_id_fkey"
            columns: ["tooth_id"]
            referencedRelation: "teeth"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "perio_charts_recorded_by_fkey"
            columns: ["recorded_by"]
            referencedRelation: "dentists"
            referencedColumns: ["id"]
          }
        ]
      }
      cdt_codes: {
        Row: {
          id: string
          code: string
          description: string
          category: string
          created_at: string
        }
        Insert: {
          id?: string
          code: string
          description: string
          category: string
          created_at?: string
        }
        Update: {
          id?: string
          code?: string
          description?: string
          category?: string
          created_at?: string
        }
        Relationships: []
      }
      treatment_plan_signatures: {
        Row: {
          id: string
          patient_id: string
          visit_id: string
          signature_data_url: string
          signed_at: string
        }
        Insert: {
          id?: string
          patient_id: string
          visit_id: string
          signature_data_url: string
          signed_at?: string
        }
        Update: {
          id?: string
          patient_id?: string
          visit_id?: string
          signature_data_url?: string
          signed_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "treatment_plan_signatures_patient_id_fkey"
            columns: ["patient_id"]
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "treatment_plan_signatures_visit_id_fkey"
            columns: ["visit_id"]
            referencedRelation: "visits"
            referencedColumns: ["id"]
          }
        ]
      }
    }
    Views: {
      condition_stats: {
        Row: {
          condition: string | null
          count: number | null
        }
        Relationships: []
      }
    }
    Functions: {
      has_role: {
        Args: { _user_id: string; _role: AppRole }
        Returns: boolean
      }
      current_role: {
        Args: Record<string, never>
        Returns: AppRole
      }
      is_clinic_member: {
        Args: { _user_id: string; _clinic_id: string }
        Returns: boolean
      }
      get_user_clinic_ids: {
        Args: { _user_id: string }
        Returns: string[]
      }
      has_clinic_role: {
        Args: { _user_id: string; _clinic_id: string; _role: AppRole }
        Returns: boolean
      }
      is_clinic_active: {
        Args: { _clinic_id: string }
        Returns: boolean
      }
      get_patient_id_from_path: {
        Args: { path: string }
        Returns: string | null
      }
      create_clinic_with_owner: {
        Args: { clinic_name: string }
        Returns: Json
      }
      accept_clinic_invite: {
        Args: { invite_token: string }
        Returns: Json
      }
    }
    Enums: {
      app_role: AppRole
    }
    CompositeTypes: Record<string, never>
  }
}

type AppRole = "admin" | "dentist" | "assistant"

type DefaultSchema = Database["public"]

export type Tables<T extends keyof DefaultSchema["Tables"]> =
  DefaultSchema["Tables"][T]["Row"]

export type TablesInsert<T extends keyof DefaultSchema["Tables"]> =
  DefaultSchema["Tables"][T]["Insert"]

export type TablesUpdate<T extends keyof DefaultSchema["Tables"]> =
  DefaultSchema["Tables"][T]["Update"]

export type Enums<T extends keyof DefaultSchema["Enums"]> =
  DefaultSchema["Enums"][T]
