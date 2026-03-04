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
    PostgrestVersion: "14.1"
  }
  public: {
    Tables: {
      company_distributions: {
        Row: {
          amount: number
          base_amount: number
          company_id: string
          created_at: string
          created_by: string | null
          id: string
          investors_count: number
          notes: string | null
          reference_label: string
        }
        Insert: {
          amount: number
          base_amount?: number
          company_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          investors_count?: number
          notes?: string | null
          reference_label: string
        }
        Update: {
          amount?: number
          base_amount?: number
          company_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          investors_count?: number
          notes?: string | null
          reference_label?: string
        }
        Relationships: [
          {
            foreignKeyName: "company_distributions_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      companies: {
        Row: {
          city: string | null
          created_at: string
          daily_yield_percent: number
          description: string | null
          employee_count: number | null
          founded_year: number | null
          id: string
          logo_url: string | null
          min_investment: number
          monthly_revenue: number
          name: string
          risk_level: string
          sector: string
          state: string | null
          status: string
          target_amount: number
          total_raised: number
          updated_at: string
        }
        Insert: {
          city?: string | null
          created_at?: string
          daily_yield_percent?: number
          description?: string | null
          employee_count?: number | null
          founded_year?: number | null
          id?: string
          logo_url?: string | null
          min_investment?: number
          monthly_revenue?: number
          name: string
          risk_level?: string
          sector: string
          state?: string | null
          status?: string
          target_amount?: number
          total_raised?: number
          updated_at?: string
        }
        Update: {
          city?: string | null
          created_at?: string
          daily_yield_percent?: number
          description?: string | null
          employee_count?: number | null
          founded_year?: number | null
          id?: string
          logo_url?: string | null
          min_investment?: number
          monthly_revenue?: number
          name?: string
          risk_level?: string
          sector?: string
          state?: string | null
          status?: string
          target_amount?: number
          total_raised?: number
          updated_at?: string
        }
        Relationships: []
      }
      deposit_requests: {
        Row: {
          amount: number
          asaas_payment_id: string | null
          asaas_payment_status: string | null
          confirmed_at: string | null
          created_at: string
          id: string
          method: string
          pix_generation_error: string | null
          pix_generation_lock_id: string | null
          pix_generation_started_at: string | null
          pix_expiry_date: string | null
          pix_payload: string | null
          pix_qr_code: string | null
          reference_code: string
          status: string
          user_id: string
        }
        Insert: {
          amount: number
          asaas_payment_id?: string | null
          asaas_payment_status?: string | null
          confirmed_at?: string | null
          created_at?: string
          id?: string
          method?: string
          pix_generation_error?: string | null
          pix_generation_lock_id?: string | null
          pix_generation_started_at?: string | null
          pix_expiry_date?: string | null
          pix_payload?: string | null
          pix_qr_code?: string | null
          reference_code?: string
          status?: string
          user_id: string
        }
        Update: {
          amount?: number
          asaas_payment_id?: string | null
          asaas_payment_status?: string | null
          confirmed_at?: string | null
          created_at?: string
          id?: string
          method?: string
          pix_generation_error?: string | null
          pix_generation_lock_id?: string | null
          pix_generation_started_at?: string | null
          pix_expiry_date?: string | null
          pix_payload?: string | null
          pix_qr_code?: string | null
          reference_code?: string
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      investments: {
        Row: {
          amount: number
          company_id: string
          created_at: string
          id: string
          invested_at: string
          status: string
          user_id: string
        }
        Insert: {
          amount: number
          company_id: string
          created_at?: string
          id?: string
          invested_at?: string
          status?: string
          user_id: string
        }
        Update: {
          amount?: number
          company_id?: string
          created_at?: string
          id?: string
          invested_at?: string
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "investments_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      investment_earnings: {
        Row: {
          amount: number
          company_id: string
          created_at: string
          distribution_id: string
          id: string
          investment_id: string
          user_id: string
        }
        Insert: {
          amount: number
          company_id: string
          created_at?: string
          distribution_id: string
          id?: string
          investment_id: string
          user_id: string
        }
        Update: {
          amount?: number
          company_id?: string
          created_at?: string
          distribution_id?: string
          id?: string
          investment_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "investment_earnings_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "investment_earnings_distribution_id_fkey"
            columns: ["distribution_id"]
            isOneToOne: false
            referencedRelation: "company_distributions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "investment_earnings_investment_id_fkey"
            columns: ["investment_id"]
            isOneToOne: false
            referencedRelation: "investments"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          asaas_customer_id: string | null
          avatar_url: string | null
          created_at: string
          full_name: string | null
          id: string
          investment_experience: string | null
          investment_goal: string | null
          investment_horizon: string | null
          monthly_income_range: string | null
          onboarding_completed_at: string | null
          planned_ticket_range: string | null
          preferred_sector: string | null
          pix_key: string | null
          profession: string | null
          risk_appetite: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          asaas_customer_id?: string | null
          avatar_url?: string | null
          created_at?: string
          full_name?: string | null
          id?: string
          investment_experience?: string | null
          investment_goal?: string | null
          investment_horizon?: string | null
          monthly_income_range?: string | null
          onboarding_completed_at?: string | null
          planned_ticket_range?: string | null
          preferred_sector?: string | null
          pix_key?: string | null
          profession?: string | null
          risk_appetite?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          asaas_customer_id?: string | null
          avatar_url?: string | null
          created_at?: string
          full_name?: string | null
          id?: string
          investment_experience?: string | null
          investment_goal?: string | null
          investment_horizon?: string | null
          monthly_income_range?: string | null
          onboarding_completed_at?: string | null
          planned_ticket_range?: string | null
          preferred_sector?: string | null
          pix_key?: string | null
          profession?: string | null
          risk_appetite?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      support_conversations: {
        Row: {
          closed_at: string | null
          created_at: string
          id: string
          last_message_at: string | null
          last_message_preview: string | null
          status: string
          unread_for_admin: number
          unread_for_user: number
          updated_at: string
          user_id: string
        }
        Insert: {
          closed_at?: string | null
          created_at?: string
          id?: string
          last_message_at?: string | null
          last_message_preview?: string | null
          status?: string
          unread_for_admin?: number
          unread_for_user?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          closed_at?: string | null
          created_at?: string
          id?: string
          last_message_at?: string | null
          last_message_preview?: string | null
          status?: string
          unread_for_admin?: number
          unread_for_user?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      support_messages: {
        Row: {
          content: string
          conversation_id: string
          created_at: string
          id: string
          read_at: string | null
          sender_id: string
          sender_role: string
        }
        Insert: {
          content: string
          conversation_id: string
          created_at?: string
          id?: string
          read_at?: string | null
          sender_id: string
          sender_role: string
        }
        Update: {
          content?: string
          conversation_id?: string
          created_at?: string
          id?: string
          read_at?: string | null
          sender_id?: string
          sender_role?: string
        }
        Relationships: [
          {
            foreignKeyName: "support_messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "support_conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      transactions: {
        Row: {
          amount: number
          company_id: string | null
          created_at: string
          description: string
          detail: string | null
          id: string
          status: string
          type: string
          user_id: string
        }
        Insert: {
          amount: number
          company_id?: string | null
          created_at?: string
          description: string
          detail?: string | null
          id?: string
          status?: string
          type: string
          user_id: string
        }
        Update: {
          amount?: number
          company_id?: string | null
          created_at?: string
          description?: string
          detail?: string | null
          id?: string
          status?: string
          type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "transactions_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      withdrawal_requests: {
        Row: {
          amount: number
          created_at: string
          id: string
          pix_key: string | null
          processed_at: string | null
          requested_at: string
          status: string
          user_id: string
        }
        Insert: {
          amount: number
          created_at?: string
          id?: string
          pix_key?: string | null
          processed_at?: string | null
          requested_at?: string
          status?: string
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          id?: string
          pix_key?: string | null
          processed_at?: string | null
          requested_at?: string
          status?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      distribute_company_earnings: {
        Args: {
          _amount: number
          _company_id: string
          _notes?: string | null
          _reference_label: string
        }
        Returns: string
      }
      get_available_balance: {
        Args: { _user_id?: string }
        Returns: number
      }
      approve_deposit: { Args: { _request_id: string }; Returns: undefined }
      approve_withdraw: { Args: { _request_id: string }; Returns: undefined }
      cancel_pix_payment_reservation: {
        Args: { _deposit_id: string; _error?: string | null; _lock_id: string }
        Returns: undefined
      }
      grant_manual_credit: {
        Args: { _amount: number; _description?: string; _user_id: string }
        Returns: string
      }
      finalize_pix_payment: {
        Args: { _deposit_id: string; _lock_id: string; _payment_id: string }
        Returns: {
          asaas_payment_id: string
          deposit_id: string
          reference_code: string
        }[]
      }
      handle_asaas_webhook: {
        Args: {
          _amount: number
          _external_reference: string
          _payment_id: string
          _payment_method?: string | null
          _payment_status: string
        }
        Returns: undefined
      }
      has_role: {
        Args: {
          _role: string
          _user_id: string
        }
        Returns: boolean
      }
      list_company_distributions: {
        Args: Record<PropertyKey, never>
        Returns: {
          amount: number
          base_amount: number
          company_id: string
          company_name: string
          created_at: string
          created_by: string | null
          id: string
          investors_count: number
          notes: string | null
          reference_label: string
        }[]
      }
      list_admin_clients: {
        Args: Record<PropertyKey, never>
        Returns: {
          created_at: string
          email: string | null
          full_name: string | null
          investment_experience: string | null
          investment_goal: string | null
          investment_horizon: string | null
          last_sign_in_at: string | null
          monthly_income_range: string | null
          onboarding_completed_at: string | null
          pending_deposit_count: number
          pending_deposits: number
          pending_withdrawal_count: number
          pending_withdrawals: number
          phone: string | null
          planned_ticket_range: string | null
          preferred_sector: string | null
          profession: string | null
          risk_appetite: string | null
          user_id: string
        }[]
      }
      list_withdrawal_requests: {
        Args: Record<PropertyKey, never>
        Returns: {
          amount: number
          created_at: string | null
          full_name: string | null
          id: string
          pix_key: string | null
          processed_at: string | null
          requested_at: string | null
          status: string
          user_id: string
        }[]
      }
      list_deposit_requests: {
        Args: Record<PropertyKey, never>
        Returns: {
          amount: number
          confirmed_at: string | null
          created_at: string | null
          full_name: string | null
          id: string
          method: string
          reference_code: string
          status: string
          user_id: string
        }[]
      }
      list_support_conversations: {
        Args: Record<PropertyKey, never>
        Returns: {
          closed_at: string | null
          created_at: string
          email: string | null
          full_name: string | null
          id: string
          last_message_at: string | null
          last_message_preview: string | null
          status: string
          unread_for_admin: number
          unread_for_user: number
          updated_at: string
          user_id: string
        }[]
      }
      get_or_create_support_conversation: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      mark_support_conversation_read: {
        Args: { _conversation_id: string }
        Returns: undefined
      }
      reject_deposit: { Args: { _request_id: string }; Returns: undefined }
      reject_withdraw: { Args: { _request_id: string }; Returns: undefined }
      reserve_pix_payment: {
        Args: { _amount: number; _deposit_id: string }
        Returns: {
          amount: number
          asaas_payment_id: string | null
          deposit_id: string
          pix_generation_lock_id: string | null
          reference_code: string
        }[]
      }
      safe_deposit: { Args: { _amount: number }; Returns: string }
      safe_invest: {
        Args: { _amount: number; _company_id: string }
        Returns: string
      }
      safe_withdraw: {
        Args: { _amount: number; _pix_key: string }
        Returns: string
      }
    }
    Enums: {
      app_role: "admin" | "moderator" | "user"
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
      app_role: ["admin", "moderator", "user"],
    },
  },
} as const
