// Generated from the public Supabase schema. Do not edit by hand.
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
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      basis_recipe_ingredients: {
        Row: {
          basis_recipe_id: string
          ingredient_id: string
          quantity: number
          restaurant_id: string
          unit: string
        }
        ComputedFields: never
        Insert: {
          basis_recipe_id: string
          ingredient_id: string
          quantity: number
          restaurant_id: string
          unit: string
        }
        Update: {
          basis_recipe_id?: string
          ingredient_id?: string
          quantity?: number
          restaurant_id?: string
          unit?: string
        }
        Relationships: [
          {
            foreignKeyName: "basis_recipe_ingredients_own_food"
            columns: ["restaurant_id", "ingredient_id"]
            isOneToOne: false
            referencedRelation: "restaurant_ingredients"
            referencedColumns: ["restaurant_id", "id"]
          },
          {
            foreignKeyName: "basis_recipe_ingredients_own_recipe"
            columns: ["restaurant_id", "basis_recipe_id"]
            isOneToOne: false
            referencedRelation: "basis_recipes"
            referencedColumns: ["restaurant_id", "id"]
          },
        ]
      }
      basis_recipes: {
        Row: {
          client_id: string
          created_at: string
          id: string
          name: string
          output_quantity: number | null
          output_unit: string
          restaurant_id: string
        }
        ComputedFields: never
        Insert: {
          client_id?: string
          created_at?: string
          id?: string
          name: string
          output_quantity?: number | null
          output_unit?: string
          restaurant_id: string
        }
        Update: {
          client_id?: string
          created_at?: string
          id?: string
          name?: string
          output_quantity?: number | null
          output_unit?: string
          restaurant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "basis_recipes_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      bls_food_nutrients: {
        Row: {
          bls_code: string
          dataset_id: string
          nutrient_code: string
          origin: string | null
          raw_value: string | null
          reference_text: string | null
          value: number | null
          value_kind: string
        }
        ComputedFields: never
        Insert: {
          bls_code: string
          dataset_id: string
          nutrient_code: string
          origin?: string | null
          raw_value?: string | null
          reference_text?: string | null
          value?: number | null
          value_kind: string
        }
        Update: {
          bls_code?: string
          dataset_id?: string
          nutrient_code?: string
          origin?: string | null
          raw_value?: string | null
          reference_text?: string | null
          value?: number | null
          value_kind?: string
        }
        Relationships: [
          {
            foreignKeyName: "bls_food_nutrients_dataset_id_bls_code_fkey"
            columns: ["dataset_id", "bls_code"]
            isOneToOne: false
            referencedRelation: "bls_foods"
            referencedColumns: ["dataset_id", "bls_code"]
          },
          {
            foreignKeyName: "bls_food_nutrients_dataset_id_nutrient_code_fkey"
            columns: ["dataset_id", "nutrient_code"]
            isOneToOne: false
            referencedRelation: "nutrients"
            referencedColumns: ["dataset_id", "code"]
          },
        ]
      }
      bls_foods: {
        Row: {
          bls_code: string
          dataset_id: string
          name_de: string
          name_en: string
          notes: string | null
          source_row: number
        }
        ComputedFields: never
        Insert: {
          bls_code: string
          dataset_id: string
          name_de: string
          name_en: string
          notes?: string | null
          source_row: number
        }
        Update: {
          bls_code?: string
          dataset_id?: string
          name_de?: string
          name_en?: string
          notes?: string | null
          source_row?: number
        }
        Relationships: [
          {
            foreignKeyName: "bls_foods_dataset_id_fkey"
            columns: ["dataset_id"]
            isOneToOne: false
            referencedRelation: "nutrition_datasets"
            referencedColumns: ["id"]
          },
        ]
      }
      dish_basis_recipes: {
        Row: {
          basis_recipe_id: string
          dish_id: string
          quantity: number
          restaurant_id: string
          unit: string
        }
        ComputedFields: never
        Insert: {
          basis_recipe_id: string
          dish_id: string
          quantity: number
          restaurant_id: string
          unit: string
        }
        Update: {
          basis_recipe_id?: string
          dish_id?: string
          quantity?: number
          restaurant_id?: string
          unit?: string
        }
        Relationships: [
          {
            foreignKeyName: "dish_basis_recipes_own_basis_unit"
            columns: ["restaurant_id", "basis_recipe_id", "unit"]
            isOneToOne: false
            referencedRelation: "basis_recipes"
            referencedColumns: ["restaurant_id", "id", "output_unit"]
          },
          {
            foreignKeyName: "dish_basis_recipes_own_dish"
            columns: ["restaurant_id", "dish_id"]
            isOneToOne: false
            referencedRelation: "dishes"
            referencedColumns: ["restaurant_id", "id"]
          },
        ]
      }
      dish_import_details: {
        Row: {
          accounting_group_name: string | null
          accounting_group_source_id: string | null
          created_at: string
          currency: string
          dish_id: string
          prices: NonNullable<Json>
          restaurant_id: string
          selected_price_index: number
          sku: string
        }
        ComputedFields: never
        Insert: {
          accounting_group_name?: string | null
          accounting_group_source_id?: string | null
          created_at?: string
          currency?: string
          dish_id: string
          prices: NonNullable<Json>
          restaurant_id: string
          selected_price_index: number
          sku: string
        }
        Update: {
          accounting_group_name?: string | null
          accounting_group_source_id?: string | null
          created_at?: string
          currency?: string
          dish_id?: string
          prices?: NonNullable<Json>
          restaurant_id?: string
          selected_price_index?: number
          sku?: string
        }
        Relationships: [
          {
            foreignKeyName: "dish_import_details_own_dish"
            columns: ["restaurant_id", "dish_id"]
            isOneToOne: false
            referencedRelation: "dishes"
            referencedColumns: ["restaurant_id", "id"]
          },
        ]
      }
      dish_ingredients: {
        Row: {
          dish_id: string
          ingredient_id: string
          quantity_g: number | null
          quantity_ml: number | null
          restaurant_id: string
        }
        ComputedFields: never
        Insert: {
          dish_id: string
          ingredient_id: string
          quantity_g?: number | null
          quantity_ml?: number | null
          restaurant_id: string
        }
        Update: {
          dish_id?: string
          ingredient_id?: string
          quantity_g?: number | null
          quantity_ml?: number | null
          restaurant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "dish_ingredients_own_dish"
            columns: ["restaurant_id", "dish_id"]
            isOneToOne: false
            referencedRelation: "dishes"
            referencedColumns: ["restaurant_id", "id"]
          },
          {
            foreignKeyName: "dish_ingredients_own_ingredient"
            columns: ["restaurant_id", "ingredient_id"]
            isOneToOne: false
            referencedRelation: "restaurant_ingredients"
            referencedColumns: ["restaurant_id", "id"]
          },
        ]
      }
      dishes: {
        Row: {
          additives: string[]
          allergens: string[]
          allergens_confirmed_at: string | null
          allergens_confirmed_by: string | null
          category: string | null
          client_id: string | null
          cooked_weight_g: number | null
          created_at: string
          id: string
          lmiv_revision: number
          manual_price: number | null
          name: string
          prep_minutes: number | null
          published_at: string | null
          published_by: string | null
          recipe_confirmed_at: string | null
          recipe_confirmed_by: string | null
          restaurant_id: string
          servings: number
          source: string | null
          source_id: string | null
        }
        ComputedFields: never
        Insert: {
          additives?: string[]
          allergens?: string[]
          allergens_confirmed_at?: string | null
          allergens_confirmed_by?: string | null
          category?: string | null
          client_id?: string | null
          cooked_weight_g?: number | null
          created_at?: string
          id?: string
          lmiv_revision?: number
          manual_price?: number | null
          name: string
          prep_minutes?: number | null
          published_at?: string | null
          published_by?: string | null
          recipe_confirmed_at?: string | null
          recipe_confirmed_by?: string | null
          restaurant_id: string
          servings?: number
          source?: string | null
          source_id?: string | null
        }
        Update: {
          additives?: string[]
          allergens?: string[]
          allergens_confirmed_at?: string | null
          allergens_confirmed_by?: string | null
          category?: string | null
          client_id?: string | null
          cooked_weight_g?: number | null
          created_at?: string
          id?: string
          lmiv_revision?: number
          manual_price?: number | null
          name?: string
          prep_minutes?: number | null
          published_at?: string | null
          published_by?: string | null
          recipe_confirmed_at?: string | null
          recipe_confirmed_by?: string | null
          restaurant_id?: string
          servings?: number
          source?: string | null
          source_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "dishes_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      nutrients: {
        Row: {
          code: string
          dataset_id: string
          formula: string | null
          formula_application: string | null
          group_de: string
          group_en: string
          name_de: string
          name_en: string
          sort_index: number
          unit: string
        }
        ComputedFields: never
        Insert: {
          code: string
          dataset_id: string
          formula?: string | null
          formula_application?: string | null
          group_de: string
          group_en: string
          name_de: string
          name_en: string
          sort_index: number
          unit: string
        }
        Update: {
          code?: string
          dataset_id?: string
          formula?: string | null
          formula_application?: string | null
          group_de?: string
          group_en?: string
          name_de?: string
          name_en?: string
          sort_index?: number
          unit?: string
        }
        Relationships: [
          {
            foreignKeyName: "nutrients_dataset_id_fkey"
            columns: ["dataset_id"]
            isOneToOne: false
            referencedRelation: "nutrition_datasets"
            referencedColumns: ["id"]
          },
        ]
      }
      nutrition_datasets: {
        Row: {
          basis_quantity: number
          basis_unit: string
          content_sha256: string
          file_manifest: NonNullable<Json>
          food_count: number
          id: string
          imported_at: string
          is_active: boolean
          nutrient_count: number
          release_year: number
          source: string
          source_url: string
          source_version: string
        }
        ComputedFields: never
        Insert: {
          basis_quantity?: number
          basis_unit?: string
          content_sha256: string
          file_manifest: NonNullable<Json>
          food_count: number
          id?: string
          imported_at?: string
          is_active?: boolean
          nutrient_count: number
          release_year: number
          source: string
          source_url: string
          source_version: string
        }
        Update: {
          basis_quantity?: number
          basis_unit?: string
          content_sha256?: string
          file_manifest?: NonNullable<Json>
          food_count?: number
          id?: string
          imported_at?: string
          is_active?: boolean
          nutrient_count?: number
          release_year?: number
          source?: string
          source_url?: string
          source_version?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          created_at: string
          id: string
          username: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id: string
          username?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          username?: string | null
        }
        Relationships: []
      }
      restaurant_ingredients: {
        Row: {
          bls_code: string | null
          client_key: string | null
          confirmed_at: string | null
          confirmed_by: string | null
          created_at: string
          dataset_id: string | null
          id: string
          name: string
          restaurant_id: string
          source_data: Json | null
          source_kind: string
        }
        ComputedFields: never
        Insert: {
          bls_code?: string | null
          client_key?: string | null
          confirmed_at?: string | null
          confirmed_by?: string | null
          created_at?: string
          dataset_id?: string | null
          id?: string
          name: string
          restaurant_id: string
          source_data?: Json | null
          source_kind?: string
        }
        Update: {
          bls_code?: string | null
          client_key?: string | null
          confirmed_at?: string | null
          confirmed_by?: string | null
          created_at?: string
          dataset_id?: string | null
          id?: string
          name?: string
          restaurant_id?: string
          source_data?: Json | null
          source_kind?: string
        }
        Relationships: [
          {
            foreignKeyName: "restaurant_ingredients_bls_food"
            columns: ["dataset_id", "bls_code"]
            isOneToOne: false
            referencedRelation: "bls_foods"
            referencedColumns: ["dataset_id", "bls_code"]
          },
          {
            foreignKeyName: "restaurant_ingredients_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      restaurant_members: {
        Row: {
          created_at: string
          restaurant_id: string
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          restaurant_id: string
          role?: string
          user_id: string
        }
        Update: {
          created_at?: string
          restaurant_id?: string
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "restaurant_members_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      restaurant_onboarding: {
        Row: {
          payload_hash: string
          request_id: string
          restaurant_id: string
          summary: NonNullable<Json>
          updated_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          payload_hash: string
          request_id: string
          restaurant_id: string
          summary: NonNullable<Json>
          updated_at?: string
          version: number
        }
        Update: {
          payload_hash?: string
          request_id?: string
          restaurant_id?: string
          summary?: NonNullable<Json>
          updated_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "restaurant_onboarding_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: true
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      restaurants: {
        Row: {
          city: string | null
          created_at: string
          id: string
          name: string
          postal_code: string | null
          street: string | null
          website: string | null
        }
        ComputedFields: never
        Insert: {
          city?: string | null
          created_at?: string
          id?: string
          name: string
          postal_code?: string | null
          street?: string | null
          website?: string | null
        }
        Update: {
          city?: string | null
          created_at?: string
          id?: string
          name?: string
          postal_code?: string | null
          street?: string | null
          website?: string | null
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      complete_restaurant_registration: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      create_restaurant: { Args: { restaurant_name: string }; Returns: string }
      delete_restaurant_dish: {
        Args: {
          base_version: number
          target_dish_id: string
          target_restaurant_id: string
        }
        Returns: number
      }
      get_basis_recipe_nutrition: {
        Args: { target_basis_recipe_id: string }
        Returns: {
          ingredient_count: number
          issues: Json
          known_ingredient_count: number
          nutrient_code: string
          output_quantity: number
          output_unit: string
          per_100: number
          recipe_total: number
          status: string
          unit: string
        }[]
      }
      get_dish_nutrition: {
        Args: { target_dish_id: string }
        Returns: {
          ingredient_count: number
          issues: Json
          known_ingredient_count: number
          nutrient_code: string
          per_serving: number
          recipe_total: number
          status: string
          unit: string
        }[]
      }
      import_lightspeed_items: {
        Args: { imported_items: Json; target_restaurant_id: string }
        Returns: number
      }
      publish_confirmed_off_products: {
        Args: {
          products: Json
          saved_request_id: string
          target_restaurant_id: string
        }
        Returns: undefined
      }
      read_restaurant_onboarding: {
        Args: { target_restaurant_id: string }
        Returns: Json
      }
      read_restaurant_onboarding_v2: {
        Args: { target_restaurant_id: string }
        Returns: Json
      }
      read_saved_off_product: { Args: { barcode: string }; Returns: Json }
      read_shared_off_product: { Args: { barcode: string }; Returns: Json }
      reset_dish_confirmations: {
        Args: { target_dish_id: string }
        Returns: undefined
      }
      save_dashboard_dish: {
        Args: {
          base_version: number
          dish_details: Json
          payload: Json
          request_id: string
          target_restaurant_id: string
        }
        Returns: Json
      }
      save_dish_allergens: {
        Args: {
          additive_codes: string[]
          allergen_codes: string[]
          confirm: boolean
          target_dish_id: string
        }
        Returns: string
      }
      save_dish_details: {
        Args: {
          dish_category: string
          dish_cooked_weight_g: number
          dish_prep_minutes: number
          target_dish_id: string
        }
        Returns: undefined
      }
      save_dish_lmiv: {
        Args: {
          additive_codes: string[]
          allergen_codes: string[]
          base_version: number
          operation: string
          target_dish_id: string
          target_restaurant_id: string
        }
        Returns: number
      }
      save_dish_lmiv_v2: {
        Args: {
          additive_codes: string[]
          allergen_codes: string[]
          base_revision: number
          operation: string
          target_dish_id: string
          target_restaurant_id: string
        }
        Returns: number
      }
      save_restaurant_onboarding: {
        Args: {
          base_version: number
          payload: Json
          request_id: string
          target_restaurant_id: string
        }
        Returns: Json
      }
      save_restaurant_onboarding_v2: {
        Args: {
          base_version: number
          payload: Json
          request_id: string
          target_restaurant_id: string
        }
        Returns: Json
      }
      set_dish_published: {
        Args: { published: boolean; target_dish_id: string }
        Returns: string
      }
      set_dish_recipe_confirmed: {
        Args: { confirmed: boolean; target_dish_id: string }
        Returns: string
      }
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
