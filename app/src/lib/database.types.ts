// Generated from the Supabase schema (supabase/migrations). Regenerate after
// every migration rather than editing by hand.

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
      accounts: {
        Row: {
          archived: boolean
          created_at: string
          deleted_at: string | null
          icon: string
          id: string
          kind: string
          name: string
          sort_order: number
          starting_balance_cents: number
          updated_at: string
          user_id: string
        }
        Insert: {
          archived?: boolean
          created_at?: string
          deleted_at?: string | null
          icon: string
          id?: string
          kind: string
          name: string
          sort_order?: number
          starting_balance_cents?: number
          updated_at?: string
          user_id?: string
        }
        Update: {
          archived?: boolean
          created_at?: string
          deleted_at?: string | null
          icon?: string
          id?: string
          kind?: string
          name?: string
          sort_order?: number
          starting_balance_cents?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      books: {
        Row: {
          created_at: string
          deleted_at: string | null
          icon: string
          id: string
          is_default: boolean
          name: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          deleted_at?: string | null
          icon?: string
          id?: string
          is_default?: boolean
          name: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          created_at?: string
          deleted_at?: string | null
          icon?: string
          id?: string
          is_default?: boolean
          name?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      budgets: {
        Row: {
          amount_cents: number
          category_id: string | null
          created_at: string
          deleted_at: string | null
          id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          amount_cents: number
          category_id?: string | null
          created_at?: string
          deleted_at?: string | null
          id?: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          amount_cents?: number
          category_id?: string | null
          created_at?: string
          deleted_at?: string | null
          id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "budgets_user_id_category_id_fkey"
            columns: ["user_id", "category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["user_id", "id"]
          },
        ]
      }
      categories: {
        Row: {
          created_at: string
          deleted_at: string | null
          hidden: boolean
          icon: string
          id: string
          key: string | null
          name: string
          sort_order: number
          tint: string
          type: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          deleted_at?: string | null
          hidden?: boolean
          icon: string
          id?: string
          key?: string | null
          name: string
          sort_order?: number
          tint: string
          type: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          created_at?: string
          deleted_at?: string | null
          hidden?: boolean
          icon?: string
          id?: string
          key?: string | null
          name?: string
          sort_order?: number
          tint?: string
          type?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      day_marks: {
        Row: {
          created_at: string
          day: string
          kind: string
          user_id: string
        }
        Insert: {
          created_at?: string
          day: string
          kind: string
          user_id: string
        }
        Update: {
          created_at?: string
          day?: string
          kind?: string
          user_id?: string
        }
        Relationships: []
      }
      entries: {
        Row: {
          account_id: string | null
          amount_cents: number
          book_id: string
          category_id: string
          created_at: string
          deleted_at: string | null
          id: string
          note: string
          occurred_at: string
          receipt_path: string | null
          recurring_id: string | null
          type: string
          updated_at: string
          user_id: string
        }
        Insert: {
          account_id?: string | null
          amount_cents: number
          book_id: string
          category_id: string
          created_at?: string
          deleted_at?: string | null
          id?: string
          note?: string
          occurred_at?: string
          receipt_path?: string | null
          recurring_id?: string | null
          type: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          account_id?: string | null
          amount_cents?: number
          book_id?: string
          category_id?: string
          created_at?: string
          deleted_at?: string | null
          id?: string
          note?: string
          occurred_at?: string
          receipt_path?: string | null
          recurring_id?: string | null
          type?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "entries_user_id_account_id_fkey"
            columns: ["user_id", "account_id"]
            isOneToOne: false
            referencedRelation: "accounts"
            referencedColumns: ["user_id", "id"]
          },
          {
            foreignKeyName: "entries_user_id_book_id_fkey"
            columns: ["user_id", "book_id"]
            isOneToOne: false
            referencedRelation: "books"
            referencedColumns: ["user_id", "id"]
          },
          {
            foreignKeyName: "entries_user_id_category_id_fkey"
            columns: ["user_id", "category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["user_id", "id"]
          },
          {
            foreignKeyName: "entries_user_id_recurring_id_fkey"
            columns: ["user_id", "recurring_id"]
            isOneToOne: false
            referencedRelation: "recurring"
            referencedColumns: ["user_id", "id"]
          },
        ]
      }
      friendships: {
        Row: {
          dog: string
          hearts: number
          last_fed: string | null
          user_id: string
        }
        Insert: {
          dog: string
          hearts?: number
          last_fed?: string | null
          user_id: string
        }
        Update: {
          dog?: string
          hearts?: number
          last_fed?: string | null
          user_id?: string
        }
        Relationships: []
      }
      level_offers: {
        Row: {
          created_at: string
          level: number
          options: string[]
          picked: string | null
          user_id: string
        }
        Insert: {
          created_at?: string
          level: number
          options: string[]
          picked?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          level?: number
          options?: string[]
          picked?: string | null
          user_id?: string
        }
        Relationships: []
      }
      owned_items: {
        Row: {
          created_at: string
          item_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          item_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          item_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "owned_items_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "shop_items"
            referencedColumns: ["id"]
          },
        ]
      }
      owned_pups: {
        Row: {
          created_at: string
          dog: string
          source: string
          stage: number
          user_id: string
        }
        Insert: {
          created_at?: string
          dog: string
          source: string
          stage?: number
          user_id: string
        }
        Update: {
          created_at?: string
          dog?: string
          source?: string
          stage?: number
          user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          backdrop: string
          created_at: string
          currency: string
          display_name: string
          id: string
          outfits: Json
          pup_names: Json
          pup_style: string
          updated_at: string
          yard: string[]
        }
        Insert: {
          backdrop?: string
          created_at?: string
          currency?: string
          display_name?: string
          id: string
          outfits?: Json
          pup_names?: Json
          pup_style?: string
          updated_at?: string
          yard?: string[]
        }
        Update: {
          backdrop?: string
          created_at?: string
          currency?: string
          display_name?: string
          id?: string
          outfits?: Json
          pup_names?: Json
          pup_style?: string
          updated_at?: string
          yard?: string[]
        }
        Relationships: []
      }
      pup_visits: {
        Row: {
          category_id: string
          created_at: string
          day: string
          dog: string | null
          user_id: string
        }
        Insert: {
          category_id: string
          created_at?: string
          day: string
          dog?: string | null
          user_id: string
        }
        Update: {
          category_id?: string
          created_at?: string
          day?: string
          dog?: string | null
          user_id?: string
        }
        Relationships: []
      }
      recurring: {
        Row: {
          account_id: string | null
          amount_cents: number
          book_id: string
          category_id: string
          created_at: string
          deleted_at: string | null
          end_date: string | null
          frequency: string
          id: string
          next_date: string
          note: string
          paused: boolean
          start_date: string
          type: string
          updated_at: string
          user_id: string
        }
        Insert: {
          account_id?: string | null
          amount_cents: number
          book_id: string
          category_id: string
          created_at?: string
          deleted_at?: string | null
          end_date?: string | null
          frequency: string
          id?: string
          next_date: string
          note?: string
          paused?: boolean
          start_date: string
          type: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          account_id?: string | null
          amount_cents?: number
          book_id?: string
          category_id?: string
          created_at?: string
          deleted_at?: string | null
          end_date?: string | null
          frequency?: string
          id?: string
          next_date?: string
          note?: string
          paused?: boolean
          start_date?: string
          type?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "recurring_user_id_account_id_fkey"
            columns: ["user_id", "account_id"]
            isOneToOne: false
            referencedRelation: "accounts"
            referencedColumns: ["user_id", "id"]
          },
          {
            foreignKeyName: "recurring_user_id_book_id_fkey"
            columns: ["user_id", "book_id"]
            isOneToOne: false
            referencedRelation: "books"
            referencedColumns: ["user_id", "id"]
          },
          {
            foreignKeyName: "recurring_user_id_category_id_fkey"
            columns: ["user_id", "category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["user_id", "id"]
          },
        ]
      }
      savings_deposits: {
        Row: {
          amount_cents: number
          created_at: string
          deleted_at: string | null
          id: string
          note: string
          occurred_at: string
          plan_id: string
          slot: number | null
          updated_at: string
          user_id: string
        }
        Insert: {
          amount_cents: number
          created_at?: string
          deleted_at?: string | null
          id?: string
          note?: string
          occurred_at?: string
          plan_id: string
          slot?: number | null
          updated_at?: string
          user_id?: string
        }
        Update: {
          amount_cents?: number
          created_at?: string
          deleted_at?: string | null
          id?: string
          note?: string
          occurred_at?: string
          plan_id?: string
          slot?: number | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "savings_deposits_user_id_plan_id_fkey"
            columns: ["user_id", "plan_id"]
            isOneToOne: false
            referencedRelation: "savings_plans"
            referencedColumns: ["user_id", "id"]
          },
        ]
      }
      savings_plans: {
        Row: {
          archived: boolean
          created_at: string
          deleted_at: string | null
          dog: string
          goal_cents: number
          id: string
          kind: string
          name: string
          start_date: string
          step_cents: number
          updated_at: string
          user_id: string
        }
        Insert: {
          archived?: boolean
          created_at?: string
          deleted_at?: string | null
          dog?: string
          goal_cents: number
          id?: string
          kind: string
          name: string
          start_date?: string
          step_cents?: number
          updated_at?: string
          user_id?: string
        }
        Update: {
          archived?: boolean
          created_at?: string
          deleted_at?: string | null
          dog?: string
          goal_cents?: number
          id?: string
          kind?: string
          name?: string
          start_date?: string
          step_cents?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      shop_items: {
        Row: {
          id: string
          kind: string
          price: number
        }
        Insert: {
          id: string
          kind: string
          price: number
        }
        Update: {
          id?: string
          kind?: string
          price?: number
        }
        Relationships: []
      }
      transfers: {
        Row: {
          amount_cents: number
          created_at: string
          deleted_at: string | null
          from_account_id: string
          id: string
          note: string
          occurred_at: string
          to_account_id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          amount_cents: number
          created_at?: string
          deleted_at?: string | null
          from_account_id: string
          id?: string
          note?: string
          occurred_at?: string
          to_account_id: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          amount_cents?: number
          created_at?: string
          deleted_at?: string | null
          from_account_id?: string
          id?: string
          note?: string
          occurred_at?: string
          to_account_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "transfers_user_id_from_account_id_fkey"
            columns: ["user_id", "from_account_id"]
            isOneToOne: false
            referencedRelation: "accounts"
            referencedColumns: ["user_id", "id"]
          },
          {
            foreignKeyName: "transfers_user_id_to_account_id_fkey"
            columns: ["user_id", "to_account_id"]
            isOneToOne: false
            referencedRelation: "accounts"
            referencedColumns: ["user_id", "id"]
          },
        ]
      }
      unlocks: {
        Row: {
          created_at: string
          key: string
          user_id: string
        }
        Insert: {
          created_at?: string
          key: string
          user_id: string
        }
        Update: {
          created_at?: string
          key?: string
          user_id?: string
        }
        Relationships: []
      }
      wallets: {
        Row: {
          biscuits: number
          bought_spots: number
          kibble: number
          level: number
          sitters: number
          updated_at: string
          user_id: string
          xp: number
        }
        Insert: {
          biscuits?: number
          bought_spots?: number
          kibble?: number
          level?: number
          sitters?: number
          updated_at?: string
          user_id: string
          xp?: number
        }
        Update: {
          biscuits?: number
          bought_spots?: number
          kibble?: number
          level?: number
          sitters?: number
          updated_at?: string
          user_id?: string
          xp?: number
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      buy_item: { Args: { p_item: string }; Returns: number }
      claim_day: { Args: { p_tz: string }; Returns: Json }
      claim_income: { Args: { p_tz: string }; Returns: number | null }
      claim_visits: { Args: { p_dogs?: string[]; p_tz: string }; Returns: number }
      feed_pup: { Args: { p_dog: string; p_tz: string }; Returns: Json }
      mark_no_spend: { Args: { p_tz: string }; Returns: Json }
      pet_pup: { Args: { p_dog: string; p_tz: string }; Returns: number | null }
      set_yard: { Args: { p_dogs: string[] }; Returns: string[] }
      pick_pup: { Args: { p_level: number; p_dog: string | null }; Returns: Json }
      buy_spot: { Args: Record<string, never>; Returns: Json }
    }
    Enums: {
      [_ in never]: never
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
    Enums: {},
  },
} as const
