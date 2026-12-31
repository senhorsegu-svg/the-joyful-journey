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
    PostgrestVersion: "14.17"
  }
  public: {
    Tables: {
      game_saves: {
        Row: { user_id: string; state: Json; extras: Json; version: number; updated_at: string }
        Insert: { user_id: string; state: Json; extras?: Json; version?: number; updated_at?: string }
        Update: { user_id?: string; state?: Json; extras?: Json; version?: number; updated_at?: string }
        Relationships: []
      }
      audit_logs: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          details: NonNullable<Json>
          id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          id?: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          id?: string
        }
        Relationships: []
      }
      cards: {
        Row: {
          card_number: number
          created_at: string
          id: string
          numbers_matrix: NonNullable<Json>
          participant_name: string
          sale_id: string | null
          status: Database["public"]["Enums"]["card_status"]
          token_uuid: string
        }
        ComputedFields: never
        Insert: {
          card_number?: number
          created_at?: string
          id?: string
          numbers_matrix: NonNullable<Json>
          participant_name: string
          sale_id?: string | null
          status?: Database["public"]["Enums"]["card_status"]
          token_uuid?: string
        }
        Update: {
          card_number?: number
          created_at?: string
          id?: string
          numbers_matrix?: NonNullable<Json>
          participant_name?: string
          sale_id?: string | null
          status?: Database["public"]["Enums"]["card_status"]
          token_uuid?: string
        }
        Relationships: [
          {
            foreignKeyName: "cards_sale_id_fkey"
            columns: ["sale_id"]
            isOneToOne: false
            referencedRelation: "sales"
            referencedColumns: ["id"]
          },
        ]
      }
      draws: {
        Row: {
          draw_order: number
          drawn_at: string
          drawn_number: number
          id: string
          round_id: string
        }
        ComputedFields: never
        Insert: {
          draw_order: number
          drawn_at?: string
          drawn_number: number
          id?: string
          round_id: string
        }
        Update: {
          draw_order?: number
          drawn_at?: string
          drawn_number?: number
          id?: string
          round_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "draws_round_id_fkey"
            columns: ["round_id"]
            isOneToOne: false
            referencedRelation: "rounds"
            referencedColumns: ["id"]
          },
        ]
      }
      payments: {
        Row: {
          amount: number
          confirmation_type: Database["public"]["Enums"]["confirmation_type"]
          confirmed_at: string | null
          created_at: string
          id: string
          method: Database["public"]["Enums"]["payment_method"]
          sale_id: string
          status: Database["public"]["Enums"]["payment_status"]
        }
        ComputedFields: never
        Insert: {
          amount: number
          confirmation_type?: Database["public"]["Enums"]["confirmation_type"]
          confirmed_at?: string | null
          created_at?: string
          id?: string
          method: Database["public"]["Enums"]["payment_method"]
          sale_id: string
          status?: Database["public"]["Enums"]["payment_status"]
        }
        Update: {
          amount?: number
          confirmation_type?: Database["public"]["Enums"]["confirmation_type"]
          confirmed_at?: string | null
          created_at?: string
          id?: string
          method?: Database["public"]["Enums"]["payment_method"]
          sale_id?: string
          status?: Database["public"]["Enums"]["payment_status"]
        }
        Relationships: [
          {
            foreignKeyName: "payments_sale_id_fkey"
            columns: ["sale_id"]
            isOneToOne: false
            referencedRelation: "sales"
            referencedColumns: ["id"]
          },
        ]
      }
      rounds: {
        Row: {
          created_at: string
          ended_at: string | null
          id: string
          round_number: number
          status: Database["public"]["Enums"]["round_status"]
          win_criteria: Database["public"]["Enums"]["win_criteria"]
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          ended_at?: string | null
          id?: string
          round_number: number
          status?: Database["public"]["Enums"]["round_status"]
          win_criteria?: Database["public"]["Enums"]["win_criteria"]
        }
        Update: {
          created_at?: string
          ended_at?: string | null
          id?: string
          round_number?: number
          status?: Database["public"]["Enums"]["round_status"]
          win_criteria?: Database["public"]["Enums"]["win_criteria"]
        }
        Relationships: []
      }
      sales: {
        Row: {
          created_at: string
          id: string
          participant_name: string
          participant_phone: string | null
          payment_method: Database["public"]["Enums"]["payment_method"] | null
          status: Database["public"]["Enums"]["sale_status"]
          total_amount: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          participant_name: string
          participant_phone?: string | null
          payment_method?: Database["public"]["Enums"]["payment_method"] | null
          status?: Database["public"]["Enums"]["sale_status"]
          total_amount?: number
        }
        Update: {
          created_at?: string
          id?: string
          participant_name?: string
          participant_phone?: string | null
          payment_method?: Database["public"]["Enums"]["payment_method"] | null
          status?: Database["public"]["Enums"]["sale_status"]
          total_amount?: number
        }
        Relationships: []
      }
      settings: {
        Row: {
          event_name: string
          id: string
          pix_key: string | null
          pix_receiver_name: string | null
          ticket_price: number
          updated_at: string
          win_criteria: Database["public"]["Enums"]["win_criteria"]
        }
        ComputedFields: never
        Insert: {
          event_name?: string
          id?: string
          pix_key?: string | null
          pix_receiver_name?: string | null
          ticket_price?: number
          updated_at?: string
          win_criteria?: Database["public"]["Enums"]["win_criteria"]
        }
        Update: {
          event_name?: string
          id?: string
          pix_key?: string | null
          pix_receiver_name?: string | null
          ticket_price?: number
          updated_at?: string
          win_criteria?: Database["public"]["Enums"]["win_criteria"]
        }
        Relationships: []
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
      winners: {
        Row: {
          card_id: string
          drawn_at: string
          final_number: number | null
          id: string
          round_id: string
        }
        ComputedFields: never
        Insert: {
          card_id: string
          drawn_at?: string
          final_number?: number | null
          id?: string
          round_id: string
        }
        Update: {
          card_id?: string
          drawn_at?: string
          final_number?: number | null
          id?: string
          round_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "winners_card_id_fkey"
            columns: ["card_id"]
            isOneToOne: false
            referencedRelation: "cards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "winners_round_id_fkey"
            columns: ["round_id"]
            isOneToOne: false
            referencedRelation: "rounds"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
    }
    Enums: {
      app_role: "admin"
      card_status: "ATIVA" | "CANCELADA" | "PREMIADA"
      confirmation_type: "MANUAL" | "AUTOMATICO"
      payment_method: "DINHEIRO" | "PIX"
      payment_status: "PENDENTE" | "CONFIRMADO" | "CANCELADO"
      round_status: "AGUARDANDO" | "EM_ANDAMENTO" | "ENCERRADA"
      sale_status: "PENDENTE" | "PAGO" | "CANCELADO"
      win_criteria: "CARTELA_CHEIA" | "LINHA" | "COLUNA" | "DIAGONAL"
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
      app_role: ["admin"],
      card_status: ["ATIVA", "CANCELADA", "PREMIADA"],
      confirmation_type: ["MANUAL", "AUTOMATICO"],
      payment_method: ["DINHEIRO", "PIX"],
      payment_status: ["PENDENTE", "CONFIRMADO", "CANCELADO"],
      round_status: ["AGUARDANDO", "EM_ANDAMENTO", "ENCERRADA"],
      sale_status: ["PENDENTE", "PAGO", "CANCELADO"],
      win_criteria: ["CARTELA_CHEIA", "LINHA", "COLUNA", "DIAGONAL"],
    },
  },
} as const
