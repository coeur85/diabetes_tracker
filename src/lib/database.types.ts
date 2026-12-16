// GENERATED-SHAPE FILE. This was written by hand to match the output of
// `supabase gen types typescript` for supabase/migrations/20261217000000_init.sql.
// It must be regenerated with `npm run db:types` once the database is reachable.

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: '14.1';
  };
  public: {
    Tables: {
      glucose_readings: {
        Row: {
          created_at: string;
          id: string;
          occurred_at: string;
          time_zone: string;
          unit: Database['public']['Enums']['glucose_unit'];
          updated_at: string;
          user_id: string;
          value: number;
        };
        Insert: {
          created_at?: string;
          id?: string;
          occurred_at: string;
          time_zone: string;
          unit: Database['public']['Enums']['glucose_unit'];
          updated_at?: string;
          user_id?: string;
          value: number;
        };
        Update: {
          created_at?: string;
          id?: string;
          occurred_at?: string;
          time_zone?: string;
          unit?: Database['public']['Enums']['glucose_unit'];
          updated_at?: string;
          user_id?: string;
          value?: number;
        };
        Relationships: [];
      };
      insulin_injections: {
        Row: {
          created_at: string;
          id: string;
          occurred_at: string;
          time_zone: string;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          created_at?: string;
          id?: string;
          occurred_at: string;
          time_zone: string;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          occurred_at?: string;
          time_zone?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      meals: {
        Row: {
          category: Database['public']['Enums']['meal_category'];
          created_at: string;
          description: string;
          id: string;
          occurred_at: string;
          time_zone: string;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          category: Database['public']['Enums']['meal_category'];
          created_at?: string;
          description: string;
          id?: string;
          occurred_at: string;
          time_zone: string;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          category?: Database['public']['Enums']['meal_category'];
          created_at?: string;
          description?: string;
          id?: string;
          occurred_at?: string;
          time_zone?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      user_settings: {
        Row: {
          created_at: string;
          glucose_unit: Database['public']['Enums']['glucose_unit'];
          updated_at: string;
          user_id: string;
        };
        Insert: {
          created_at?: string;
          glucose_unit?: Database['public']['Enums']['glucose_unit'];
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          created_at?: string;
          glucose_unit?: Database['public']['Enums']['glucose_unit'];
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      [_ in never]: never;
    };
    Enums: {
      glucose_unit: 'mg/dL' | 'mmol/L';
      meal_category: 'breakfast' | 'lunch' | 'dinner' | 'snack' | 'fourth_meal';
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DefaultSchema = Database[Extract<keyof Database, 'public'>];

export type Tables<T extends keyof DefaultSchema['Tables']> = DefaultSchema['Tables'][T]['Row'];
export type TablesInsert<T extends keyof DefaultSchema['Tables']> =
  DefaultSchema['Tables'][T]['Insert'];
export type TablesUpdate<T extends keyof DefaultSchema['Tables']> =
  DefaultSchema['Tables'][T]['Update'];
export type Enums<T extends keyof DefaultSchema['Enums']> = DefaultSchema['Enums'][T];

export const Constants = {
  public: {
    Enums: {
      glucose_unit: ['mg/dL', 'mmol/L'],
      meal_category: ['breakfast', 'lunch', 'dinner', 'snack', 'fourth_meal'],
    },
  },
} as const;
