import type { ConditionLabel, SurfLevel } from "./domain";

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          pseudo: string;
          email: string;
          surf_level: SurfLevel;
          board_model: string | null;
          home_city: string | null;
          role: "user" | "admin";
          created_at: string;
          updated_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["profiles"]["Row"]> & {
          id: string;
          pseudo: string;
          email: string;
        };
        Update: Partial<Database["public"]["Tables"]["profiles"]["Row"]>;
      };
      spots: {
        Row: import("./domain").Spot;
        Insert: Partial<import("./domain").Spot> & {
          name: string;
          slug: string;
          latitude: number;
          longitude: number;
          recommended_level: SurfLevel;
        };
        Update: Partial<import("./domain").Spot>;
      };
      spot_conditions: {
        Row: import("./domain").SpotCondition;
        Insert: Partial<import("./domain").SpotCondition> & {
          spot_id: string;
          forecast_time: string;
          condition_label?: ConditionLabel;
        };
        Update: Partial<import("./domain").SpotCondition>;
      };
      favorite_spots: {
        Row: { id: string; user_id: string; spot_id: string; created_at: string };
        Insert: { id?: string; user_id: string; spot_id: string; created_at?: string };
        Update: Partial<{ id: string; user_id: string; spot_id: string; created_at: string }>;
      };
      ai_summaries: {
        Row: {
          id: string;
          spot_id: string;
          user_id: string | null;
          forecast_time: string | null;
          summary: string;
          model: string | null;
          input_snapshot: unknown | null;
          created_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["ai_summaries"]["Row"]> & {
          spot_id: string;
          summary: string;
        };
        Update: Partial<Database["public"]["Tables"]["ai_summaries"]["Row"]>;
      };
      sync_logs: {
        Row: { id: string; job_name: string; status: "success" | "error" | "partial"; message: string | null; metadata: unknown | null; created_at: string };
        Insert: { id?: string; job_name: string; status: "success" | "error" | "partial"; message?: string | null; metadata?: unknown | null; created_at?: string };
        Update: Partial<Database["public"]["Tables"]["sync_logs"]["Row"]>;
      };
      admin_audit_logs: {
        Row: { id: string; admin_user_id: string | null; action: string; entity_type: string; entity_id: string | null; metadata: unknown | null; created_at: string };
        Insert: Partial<Database["public"]["Tables"]["admin_audit_logs"]["Row"]> & { action: string; entity_type: string };
        Update: Partial<Database["public"]["Tables"]["admin_audit_logs"]["Row"]>;
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
