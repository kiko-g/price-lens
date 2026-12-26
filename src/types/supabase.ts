export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "12.2.3"
  }
  public: {
    Tables: {
      alert_events: {
        Row: {
          channel: string
          id: number
          new_price: number
          old_price: number
          price_change_pct: number
          sent_at: string
          store_product_id: number
          subscription_id: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          channel?: string
          id?: never
          new_price: number
          old_price: number
          price_change_pct: number
          sent_at?: string
          store_product_id: number
          subscription_id: number
          user_id: string
        }
        Update: {
          channel?: string
          id?: never
          new_price?: number
          old_price?: number
          price_change_pct?: number
          sent_at?: string
          store_product_id?: number
          subscription_id?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "alert_events_store_product_id_fkey"
            columns: ["store_product_id"]
            isOneToOne: false
            referencedRelation: "store_products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "alert_events_store_product_id_fkey"
            columns: ["store_product_id"]
            isOneToOne: false
            referencedRelation: "store_products_with_canonical"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "alert_events_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "price_alert_subscriptions"
            referencedColumns: ["id"]
          },
        ]
      }
      analytics_snapshots: {
        Row: {
          computed_at: string
          data: NonNullable<Json>
          duration_ms: number | null
          id: number
          triggered_by: string
        }
        ComputedFields: never
        Insert: {
          computed_at?: string
          data: NonNullable<Json>
          duration_ms?: number | null
          id?: never
          triggered_by?: string
        }
        Update: {
          computed_at?: string
          data?: NonNullable<Json>
          duration_ms?: number | null
          id?: never
          triggered_by?: string
        }
        Relationships: []
      }
      app_settings: {
        Row: {
          key: string
          updated_at: string
          updated_by: string | null
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          key: string
          updated_at?: string
          updated_by?: string | null
          value?: NonNullable<Json>
        }
        Update: {
          key?: string
          updated_at?: string
          updated_by?: string | null
          value?: NonNullable<Json>
        }
        Relationships: []
      }
      canonical_categories: {
        Row: {
          created_at: string | null
          default_priority: number
          id: number
          level: number
          name: string
          parent_id: number | null
          tracked: boolean
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          default_priority?: number
          id?: number
          level: number
          name: string
          parent_id?: number | null
          tracked?: boolean
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          default_priority?: number
          id?: number
          level?: number
          name?: string
          parent_id?: number | null
          tracked?: boolean
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "canonical_categories_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "canonical_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      canonical_products: {
        Row: {
          barcode_count: number
          brand: string | null
          created_at: string
          id: number
          name: string
          source: string
          store_count: number
          updated_at: string
          volume_unit: string | null
          volume_value: number | null
        }
        ComputedFields: never
        Insert: {
          barcode_count?: number
          brand?: string | null
          created_at?: string
          id?: number
          name: string
          source?: string
          store_count?: number
          updated_at?: string
          volume_unit?: string | null
          volume_value?: number | null
        }
        Update: {
          barcode_count?: number
          brand?: string | null
          created_at?: string
          id?: number
          name?: string
          source?: string
          store_count?: number
          updated_at?: string
          volume_unit?: string | null
          volume_value?: number | null
        }
        Relationships: []
      }
      category_mappings: {
        Row: {
          canonical_category_id: number
          created_at: string | null
          id: number
          origin_id: number
          store_category: string
          store_category_2: string | null
          store_category_3: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          canonical_category_id: number
          created_at?: string | null
          id?: number
          origin_id: number
          store_category: string
          store_category_2?: string | null
          store_category_3?: string | null
          updated_at?: string | null
        }
        Update: {
          canonical_category_id?: number
          created_at?: string | null
          id?: number
          origin_id?: number
          store_category?: string
          store_category_2?: string | null
          store_category_3?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "category_mappings_canonical_category_id_fkey"
            columns: ["canonical_category_id"]
            isOneToOne: false
            referencedRelation: "canonical_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "category_mappings_origin_id_fkey"
            columns: ["origin_id"]
            isOneToOne: false
            referencedRelation: "supermarkets"
            referencedColumns: ["id"]
          },
        ]
      }
      data_health_snapshots: {
        Row: {
          computed_at: string
          data: NonNullable<Json>
          duration_ms: number | null
          id: number
          triggered_by: string
        }
        ComputedFields: never
        Insert: {
          computed_at?: string
          data: NonNullable<Json>
          duration_ms?: number | null
          id?: never
          triggered_by?: string
        }
        Update: {
          computed_at?: string
          data?: NonNullable<Json>
          duration_ms?: number | null
          id?: never
          triggered_by?: string
        }
        Relationships: []
      }
      discovery_runs: {
        Row: {
          completed_at: string | null
          created_at: string
          discovery_source: string
          errors: Json | null
          id: number
          metadata: Json | null
          origin_id: number
          started_at: string
          status: string
          urls_existing: number
          urls_found: number
          urls_invalid: number
          urls_new: number
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          created_at?: string
          discovery_source: string
          errors?: Json | null
          id?: number
          metadata?: Json | null
          origin_id: number
          started_at?: string
          status: string
          urls_existing?: number
          urls_found?: number
          urls_invalid?: number
          urls_new?: number
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          discovery_source?: string
          errors?: Json | null
          id?: number
          metadata?: Json | null
          origin_id?: number
          started_at?: string
          status?: string
          urls_existing?: number
          urls_found?: number
          urls_invalid?: number
          urls_new?: number
        }
        Relationships: [
          {
            foreignKeyName: "discovery_runs_origin_id_fkey"
            columns: ["origin_id"]
            isOneToOne: false
            referencedRelation: "supermarkets"
            referencedColumns: ["id"]
          },
        ]
      }
      price_alert_subscriptions: {
        Row: {
          created_at: string
          id: number
          is_active: boolean
          store_product_id: number
          threshold_type: string
          threshold_value: number | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: never
          is_active?: boolean
          store_product_id: number
          threshold_type?: string
          threshold_value?: number | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: never
          is_active?: boolean
          store_product_id?: number
          threshold_type?: string
          threshold_value?: number | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "price_alert_subscriptions_store_product_id_fkey"
            columns: ["store_product_id"]
            isOneToOne: false
            referencedRelation: "store_products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "price_alert_subscriptions_store_product_id_fkey"
            columns: ["store_product_id"]
            isOneToOne: false
            referencedRelation: "store_products_with_canonical"
            referencedColumns: ["id"]
          },
        ]
      }
      prices: {
        Row: {
          created_at: string
          deposit_amount: number | null
          discount: number | null
          id: number
          price: number | null
          price_per_major_unit: number | null
          price_recommended: number | null
          store_product_id: number
          updated_at: string | null
          valid_from: string
          valid_to: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          deposit_amount?: number | null
          discount?: number | null
          id?: number
          price?: number | null
          price_per_major_unit?: number | null
          price_recommended?: number | null
          store_product_id: number
          updated_at?: string | null
          valid_from?: string
          valid_to?: string | null
        }
        Update: {
          created_at?: string
          deposit_amount?: number | null
          discount?: number | null
          id?: number
          price?: number | null
          price_per_major_unit?: number | null
          price_recommended?: number | null
          store_product_id?: number
          updated_at?: string | null
          valid_from?: string
          valid_to?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "prices_supermarket_product_id_fkey"
            columns: ["store_product_id"]
            isOneToOne: false
            referencedRelation: "store_products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "prices_supermarket_product_id_fkey"
            columns: ["store_product_id"]
            isOneToOne: false
            referencedRelation: "store_products_with_canonical"
            referencedColumns: ["id"]
          },
        ]
      }
      product_view_counts: {
        Row: {
          store_product_id: number
          view_count: number
          view_date: string
        }
        ComputedFields: never
        Insert: {
          store_product_id: number
          view_count?: number
          view_date: string
        }
        Update: {
          store_product_id?: number
          view_count?: number
          view_date?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_view_counts_store_product_id_fkey"
            columns: ["store_product_id"]
            isOneToOne: false
            referencedRelation: "store_products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_view_counts_store_product_id_fkey"
            columns: ["store_product_id"]
            isOneToOne: false
            referencedRelation: "store_products_with_canonical"
            referencedColumns: ["id"]
          },
        ]
      }
      product_views: {
        Row: {
          id: number
          store_product_id: number
          user_id: string | null
          view_date: string
          viewed_at: string
        }
        ComputedFields: never
        Insert: {
          id?: never
          store_product_id: number
          user_id?: string | null
          view_date?: string
          viewed_at?: string
        }
        Update: {
          id?: never
          store_product_id?: number
          user_id?: string | null
          view_date?: string
          viewed_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_views_store_product_id_fkey"
            columns: ["store_product_id"]
            isOneToOne: false
            referencedRelation: "store_products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_views_store_product_id_fkey"
            columns: ["store_product_id"]
            isOneToOne: false
            referencedRelation: "store_products_with_canonical"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          full_name: string | null
          id: string
          plan: Database["public"]["Enums"]["plan_tier"]
          preferred_origin_ids: number[]
          role: Database["public"]["Enums"]["user_role"]
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          full_name?: string | null
          id: string
          plan?: Database["public"]["Enums"]["plan_tier"]
          preferred_origin_ids?: number[]
          role?: Database["public"]["Enums"]["user_role"]
          updated_at?: string | null
        }
        Update: {
          avatar_url?: string | null
          full_name?: string | null
          id?: string
          plan?: Database["public"]["Enums"]["plan_tier"]
          preferred_origin_ids?: number[]
          role?: Database["public"]["Enums"]["user_role"]
          updated_at?: string | null
        }
        Relationships: []
      }
      scheduler_runs: {
        Row: {
          batches_sent: number
          by_lane: Json | null
          by_priority: Json | null
          dry_run: boolean
          duration_ms: number | null
          error: string | null
          finished_at: string | null
          id: number
          lane_fill: NonNullable<Json>
          lane_quotas: NonNullable<Json>
          qstash_error: string | null
          scheduled_total: number
          started_at: string
        }
        ComputedFields: never
        Insert: {
          batches_sent?: number
          by_lane?: Json | null
          by_priority?: Json | null
          dry_run?: boolean
          duration_ms?: number | null
          error?: string | null
          finished_at?: string | null
          id?: number
          lane_fill: NonNullable<Json>
          lane_quotas: NonNullable<Json>
          qstash_error?: string | null
          scheduled_total?: number
          started_at?: string
        }
        Update: {
          batches_sent?: number
          by_lane?: Json | null
          by_priority?: Json | null
          dry_run?: boolean
          duration_ms?: number | null
          error?: string | null
          finished_at?: string | null
          id?: number
          lane_fill?: NonNullable<Json>
          lane_quotas?: NonNullable<Json>
          qstash_error?: string | null
          scheduled_total?: number
          started_at?: string
        }
        Relationships: []
      }
      scrape_runs: {
        Row: {
          avg_duration_ms: number | null
          batch_id: string
          duration_ms: number | null
          error: string | null
          failed: number
          finished_at: string | null
          id: number
          lane: string | null
          started_at: string
          success: number
          total: number
        }
        ComputedFields: never
        Insert: {
          avg_duration_ms?: number | null
          batch_id: string
          duration_ms?: number | null
          error?: string | null
          failed?: number
          finished_at?: string | null
          id?: number
          lane?: string | null
          started_at?: string
          success?: number
          total?: number
        }
        Update: {
          avg_duration_ms?: number | null
          batch_id?: string
          duration_ms?: number | null
          error?: string | null
          failed?: number
          finished_at?: string | null
          id?: number
          lane?: string | null
          started_at?: string
          success?: number
          total?: number
        }
        Relationships: []
      }
      scrape_runs_daily: {
        Row: {
          avg_duration_ms: number | null
          batch_count: number
          failed: number
          lane: string
          rolled_up_at: string
          run_day: string
          success: number
          total: number
        }
        ComputedFields: never
        Insert: {
          avg_duration_ms?: number | null
          batch_count?: number
          failed?: number
          lane?: string
          rolled_up_at?: string
          run_day: string
          success?: number
          total?: number
        }
        Update: {
          avg_duration_ms?: number | null
          batch_count?: number
          failed?: number
          lane?: string
          rolled_up_at?: string
          run_day?: string
          success?: number
          total?: number
        }
        Relationships: []
      }
      shopping_list_items: {
        Row: {
          checked: boolean
          created_at: string
          id: number
          list_id: number
          quantity: number
          store_product_id: number
        }
        ComputedFields: never
        Insert: {
          checked?: boolean
          created_at?: string
          id?: never
          list_id: number
          quantity?: number
          store_product_id: number
        }
        Update: {
          checked?: boolean
          created_at?: string
          id?: never
          list_id?: number
          quantity?: number
          store_product_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "shopping_list_items_list_id_fkey"
            columns: ["list_id"]
            isOneToOne: false
            referencedRelation: "shopping_lists"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shopping_list_items_store_product_id_fkey"
            columns: ["store_product_id"]
            isOneToOne: false
            referencedRelation: "store_products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shopping_list_items_store_product_id_fkey"
            columns: ["store_product_id"]
            isOneToOne: false
            referencedRelation: "store_products_with_canonical"
            referencedColumns: ["id"]
          },
        ]
      }
      shopping_lists: {
        Row: {
          created_at: string
          id: number
          name: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: never
          name?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: never
          name?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      store_product_relevance: {
        Row: {
          relevance: number
          store_product_id: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          relevance: number
          store_product_id: number
          updated_at?: string
        }
        Update: {
          relevance?: number
          store_product_id?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "store_product_relevance_store_product_id_fkey"
            columns: ["store_product_id"]
            isOneToOne: true
            referencedRelation: "store_products"
            referencedColumns: ["id"]
          },
        ]
      }
      store_product_successors: {
        Row: {
          applied_at: string
          predecessor_id: number
          reason: string
          successor_id: number
        }
        ComputedFields: never
        Insert: {
          applied_at?: string
          predecessor_id: number
          reason?: string
          successor_id: number
        }
        Update: {
          applied_at?: string
          predecessor_id?: number
          reason?: string
          successor_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "store_product_successors_predecessor_id_fkey"
            columns: ["predecessor_id"]
            isOneToOne: true
            referencedRelation: "store_products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "store_product_successors_successor_id_fkey"
            columns: ["successor_id"]
            isOneToOne: false
            referencedRelation: "store_products"
            referencedColumns: ["id"]
          },
        ]
      }
      store_products: {
        Row: {
          available: boolean
          barcode: string | null
          brand: string | null
          canonical_product_id: number | null
          category: string | null
          category_2: string | null
          category_3: string | null
          created_at: string | null
          deposit_amount: number | null
          discount: number | null
          id: number
          image: string | null
          last_http_status: number | null
          last_price_change_at: string | null
          major_unit: string | null
          name: string | null
          origin_id: number | null
          pack: string | null
          price: number | null
          price_change_pct: number | null
          price_drop_smart_score: number | null
          price_per_major_unit: number | null
          price_recommended: number | null
          price_stats_cv_ln_90d: number | null
          price_stats_obs_90d: number | null
          price_stats_updated_at: string | null
          priority: number | null
          priority_source: Database["public"]["Enums"]["priority_source_type"] | null
          priority_updated_at: string | null
          scraped_at: string | null
          search_vector: unknown
          trade_item_id: number | null
          updated_at: string | null
          url: string | null
        }
        ComputedFields: never
        Insert: {
          available?: boolean
          barcode?: string | null
          brand?: string | null
          canonical_product_id?: number | null
          category?: string | null
          category_2?: string | null
          category_3?: string | null
          created_at?: string | null
          deposit_amount?: number | null
          discount?: number | null
          id?: number
          image?: string | null
          last_http_status?: number | null
          last_price_change_at?: string | null
          major_unit?: string | null
          name?: string | null
          origin_id?: number | null
          pack?: string | null
          price?: number | null
          price_change_pct?: number | null
          price_drop_smart_score?: number | null
          price_per_major_unit?: number | null
          price_recommended?: number | null
          price_stats_cv_ln_90d?: number | null
          price_stats_obs_90d?: number | null
          price_stats_updated_at?: string | null
          priority?: number | null
          priority_source?: Database["public"]["Enums"]["priority_source_type"] | null
          priority_updated_at?: string | null
          scraped_at?: string | null
          search_vector?: unknown
          trade_item_id?: number | null
          updated_at?: string | null
          url?: string | null
        }
        Update: {
          available?: boolean
          barcode?: string | null
          brand?: string | null
          canonical_product_id?: number | null
          category?: string | null
          category_2?: string | null
          category_3?: string | null
          created_at?: string | null
          deposit_amount?: number | null
          discount?: number | null
          id?: number
          image?: string | null
          last_http_status?: number | null
          last_price_change_at?: string | null
          major_unit?: string | null
          name?: string | null
          origin_id?: number | null
          pack?: string | null
          price?: number | null
          price_change_pct?: number | null
          price_drop_smart_score?: number | null
          price_per_major_unit?: number | null
          price_recommended?: number | null
          price_stats_cv_ln_90d?: number | null
          price_stats_obs_90d?: number | null
          price_stats_updated_at?: string | null
          priority?: number | null
          priority_source?: Database["public"]["Enums"]["priority_source_type"] | null
          priority_updated_at?: string | null
          scraped_at?: string | null
          search_vector?: unknown
          trade_item_id?: number | null
          updated_at?: string | null
          url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "products_origin_id_fkey"
            columns: ["origin_id"]
            isOneToOne: false
            referencedRelation: "supermarkets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "store_products_canonical_product_id_fkey"
            columns: ["canonical_product_id"]
            isOneToOne: false
            referencedRelation: "canonical_products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "store_products_trade_item_id_fkey"
            columns: ["trade_item_id"]
            isOneToOne: false
            referencedRelation: "trade_items"
            referencedColumns: ["id"]
          },
        ]
      }
      supermarkets: {
        Row: {
          id: number
          name: string | null
        }
        ComputedFields: never
        Insert: {
          id?: never
          name?: string | null
        }
        Update: {
          id?: never
          name?: string | null
        }
        Relationships: []
      }
      trade_items: {
        Row: {
          canonical_product_id: number | null
          created_at: string
          gs1_prefix: string | null
          gtin: string
          gtin_format: string
          id: number
          off_product_name: string | null
          source: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          canonical_product_id?: number | null
          created_at?: string
          gs1_prefix?: string | null
          gtin: string
          gtin_format: string
          id?: number
          off_product_name?: string | null
          source?: string
          updated_at?: string
        }
        Update: {
          canonical_product_id?: number | null
          created_at?: string
          gs1_prefix?: string | null
          gtin?: string
          gtin_format?: string
          id?: number
          off_product_name?: string | null
          source?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "trade_items_canonical_product_id_fkey"
            columns: ["canonical_product_id"]
            isOneToOne: false
            referencedRelation: "canonical_products"
            referencedColumns: ["id"]
          },
        ]
      }
      user_achievements: {
        Row: {
          achievement_key: string
          id: number
          unlocked_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          achievement_key: string
          id?: never
          unlocked_at?: string
          user_id: string
        }
        Update: {
          achievement_key?: string
          id?: never
          unlocked_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_activity_log: {
        Row: {
          activity_date: string
          activity_type: string
          created_at: string
          id: number
          metadata: Json | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          activity_date?: string
          activity_type: string
          created_at?: string
          id?: never
          metadata?: Json | null
          user_id: string
        }
        Update: {
          activity_date?: string
          activity_type?: string
          created_at?: string
          id?: never
          metadata?: Json | null
          user_id?: string
        }
        Relationships: []
      }
      user_favorites: {
        Row: {
          created_at: string | null
          id: number
          store_product_id: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: number
          store_product_id: number
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: number
          store_product_id?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_favorites_store_product_id_fkey"
            columns: ["store_product_id"]
            isOneToOne: false
            referencedRelation: "store_products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_favorites_store_product_id_fkey"
            columns: ["store_product_id"]
            isOneToOne: false
            referencedRelation: "store_products_with_canonical"
            referencedColumns: ["id"]
          },
        ]
      }
      vetoed_store_skus: {
        Row: {
          origin_id: number
          sku: string
          store_category: string | null
          vetoed_at: string
        }
        ComputedFields: never
        Insert: {
          origin_id: number
          sku: string
          store_category?: string | null
          vetoed_at?: string
        }
        Update: {
          origin_id?: number
          sku?: string
          store_category?: string | null
          vetoed_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "vetoed_store_skus_origin_id_fkey"
            columns: ["origin_id"]
            isOneToOne: false
            referencedRelation: "supermarkets"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      store_products_with_canonical: {
        Row: {
          available: boolean | null
          barcode: string | null
          brand: string | null
          canonical_category_id: number | null
          canonical_category_name: string | null
          canonical_category_name_2: string | null
          canonical_category_name_3: string | null
          canonical_level: number | null
          canonical_parent_id: number | null
          canonical_parent_id_2: number | null
          canonical_product_id: number | null
          category: string | null
          category_2: string | null
          category_3: string | null
          created_at: string | null
          discount: number | null
          id: number | null
          image: string | null
          last_http_status: number | null
          last_price_change_at: string | null
          major_unit: string | null
          name: string | null
          origin_id: number | null
          pack: string | null
          price: number | null
          price_change_pct: number | null
          price_drop_smart_score: number | null
          price_per_major_unit: number | null
          price_recommended: number | null
          price_stats_cv_ln_90d: number | null
          price_stats_obs_90d: number | null
          price_stats_updated_at: string | null
          priority: number | null
          priority_source: Database["public"]["Enums"]["priority_source_type"] | null
          priority_updated_at: string | null
          scraped_at: string | null
          search_vector: unknown
          trade_item_id: number | null
          updated_at: string | null
          url: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "canonical_categories_parent_id_fkey"
            columns: ["canonical_parent_id_2"]
            isOneToOne: false
            referencedRelation: "canonical_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "canonical_categories_parent_id_fkey"
            columns: ["canonical_parent_id"]
            isOneToOne: false
            referencedRelation: "canonical_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "category_mappings_canonical_category_id_fkey"
            columns: ["canonical_category_id"]
            isOneToOne: false
            referencedRelation: "canonical_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "products_origin_id_fkey"
            columns: ["origin_id"]
            isOneToOne: false
            referencedRelation: "supermarkets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "store_products_canonical_product_id_fkey"
            columns: ["canonical_product_id"]
            isOneToOne: false
            referencedRelation: "canonical_products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "store_products_trade_item_id_fkey"
            columns: ["trade_item_id"]
            isOneToOne: false
            referencedRelation: "trade_items"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      apply_barcode_successors: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      bulk_link_trade_items: {
        Args: { cp_ids: number[]; ti_ids: number[] }
        Returns: number
      }
      compute_analytics_snapshot: {
        Args: { p_triggered_by?: string }
        Returns: Json
      }
      compute_data_health_snapshot: {
        Args: { p_triggered_by?: string }
        Returns: Json
      }
      compute_store_product_relevance: {
        Args: { p_weights: Json }
        Returns: Json
      }
      count_canonical_products: {
        Args: {
          min_barcodes?: number
          min_stores?: number
          search_term?: string
        }
        Returns: number
      }
      count_orphan_trade_items: {
        Args: { search_term?: string }
        Returns: number
      }
      count_orphaned_canonicals: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      count_phantom_scraped_products: {
        Args: { active_priorities: number[] }
        Returns: number
      }
      count_tracked_products_by_priority: {
        Args: { p_origin_ids: number[]; p_priorities: number[] }
        Returns: {
          priority: number
          total: number
        }[]
      }
      current_deals: {
        Args: { p_origin_id?: number }
        Returns: {
          category: string
          category_2: string
          category_3: string
          deal_percent: number
          deal_rank: number
          deal_savings: number
          origin_id: number
          store_product_id: number
        }[]
      }
      delete_canonical_product: {
        Args: { target_id: number }
        Returns: undefined
      }
      delete_stale_anonymous_users: {
        Args: { p_inactive_days?: number; p_limit?: number }
        Returns: number
      }
      denormalize_canonical_ids: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      denormalize_canonical_ids_batch: {
        Args: { batch_size?: number }
        Returns: number
      }
      get_activity_window_stats: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      get_admin_overview_stats: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      get_category_mapping_stats: {
        Args: Record<PropertyKey, never>
        Returns: {
          coverage_percentage: number
          mapped_products: number
          mapped_tuples: number
          origin_id: number
          origin_name: string
          total_products: number
          total_tuples: number
          unmapped_tuples: number
        }[]
      }
      get_deal_category_counts: {
        Args: { p_min_discount?: number; p_origin_id?: number }
        Returns: {
          category_id: number
          deals: number
          name: string
        }[]
      }
      get_deals_feed: {
        Args: {
          p_category_id?: number
          p_limit?: number
          p_min_discount?: number
          p_offset?: number
          p_origin_id?: number
          p_sort?: string
        }
        Returns: {
          deal_percent: number
          deal_rank: number
          deal_savings: number
          store_product_id: number
        }[]
      }
      get_distinct_categories: {
        Args: Record<PropertyKey, never>
        Returns: {
          category: string
          category_2: string
          category_3: string
        }[]
      }
      get_distinct_store_category_tuples: {
        Args: Record<PropertyKey, never>
        Returns: {
          origin_id: number
          product_count: number
          store_category: string
          store_category_2: string
          store_category_3: string
        }[]
      }
      get_orphan_trade_items: {
        Args: {
          result_limit?: number
          result_offset?: number
          search_term?: string
        }
        Returns: {
          canonical_brand: string
          canonical_name: string
          canonical_product_id: number
          gs1_prefix: string
          gtin: string
          off_product_name: string
          trade_item_id: number
        }[]
      }
      get_phantom_scraped_products: {
        Args: { active_priorities: number[]; max_results?: number }
        Returns: {
          id: number
          name: string
          priority: number
          updated_at: string
        }[]
      }
      get_relevance_priority_comparison: {
        Args: { p_daily_threshold?: number; p_limit?: number; p_low_threshold?: number }
        Returns: Json
      }
      get_relevance_refresh_queue: {
        Args: {
          p_daily_capacity: number
          p_limit: number
          p_origin_ids: number[]
          p_policy: Json
          p_retry_hours?: number
        }
        Returns: Json
      }
      get_schedule_stats: {
        Args: { priority_refresh_hours?: Json }
        Returns: {
          fresh: number
          never_scraped: number
          priority: number
          stale_actionable: number
          staleness_threshold_hours: number
          total: number
          unavailable: number
        }[]
      }
      get_store_product_successor: {
        Args: { p_store_product_id: number }
        Returns: number
      }
      get_unsynced_high_priority_products: {
        Args: Record<PropertyKey, never>
        Returns: {
          available: boolean
          barcode: string | null
          brand: string | null
          canonical_product_id: number | null
          category: string | null
          category_2: string | null
          category_3: string | null
          created_at: string | null
          deposit_amount: number | null
          discount: number | null
          id: number
          image: string | null
          last_http_status: number | null
          last_price_change_at: string | null
          major_unit: string | null
          name: string | null
          origin_id: number | null
          pack: string | null
          price: number | null
          price_change_pct: number | null
          price_drop_smart_score: number | null
          price_per_major_unit: number | null
          price_recommended: number | null
          price_stats_cv_ln_90d: number | null
          price_stats_obs_90d: number | null
          price_stats_updated_at: string | null
          priority: number | null
          priority_source: Database["public"]["Enums"]["priority_source_type"] | null
          priority_updated_at: string | null
          scraped_at: string | null
          search_vector: unknown
          trade_item_id: number | null
          updated_at: string | null
          url: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "store_products"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      immutable_unaccent: { Args: { "": string }; Returns: string }
      is_reviewer: { Args: Record<PropertyKey, never>; Returns: boolean }
      list_canonical_products: {
        Args: {
          min_barcodes?: number
          min_stores?: number
          result_limit?: number
          result_offset?: number
          search_term?: string
        }
        Returns: {
          barcodes: number
          brand: string
          canonical_id: number
          name: string
          source: string
          stores: number
        }[]
      }
      list_canonical_pvr_split_suspect_groups: {
        Args: {
          p_limit?: number
          p_max_exclusive?: number
          p_min_name_similarity?: number
          p_min_size?: number
          p_source?: string
        }
        Returns: {
          brand_key: string
          canonical_ids: number[]
          canonical_names: string[]
          group_size: number
          name_similarity: number
          pvr_value: number
        }[]
      }
      refresh_canonical_counts_batch: {
        Args: { batch_size?: number }
        Returns: number
      }
      refresh_store_product_price_stats_batch: {
        Args: { p_batch_size?: number }
        Returns: Json
      }
      refresh_volatility_factor: {
        Args: {
          p_cv: number
          p_saturation: number
          p_stable: number
          p_volatile: number
        }
        Returns: number
      }
      relevance_score: {
        Args: {
          p_category_priority: number
          p_favorites: number
          p_has_barcode: boolean
          p_fresh: boolean
          p_manual_priority: number
          p_multi_chain: boolean
          p_views_30d: number
          p_weights: Json
        }
        Returns: number
      }
      resolve_category_governance: {
        Args: {
          p_category: string
          p_category_2?: string
          p_category_3?: string
          p_origin_id: number
        }
        Returns: {
          canonical_category_id: number
          canonical_category_name: string
          default_priority: number
          tracked: boolean
        }[]
      }
      rollup_scrape_runs_retention: {
        Args: { p_keep_days?: number; p_max_days?: number }
        Returns: Json
      }
      search_canonical_products: {
        Args: { result_limit?: number; search_term: string }
        Returns: {
          barcode_count: number
          brand: string
          id: number
          name: string
        }[]
      }
      search_products_ranked: {
        Args: { query_text: string }
        Returns: {
          available: boolean
          barcode: string | null
          brand: string | null
          canonical_product_id: number | null
          category: string | null
          category_2: string | null
          category_3: string | null
          created_at: string | null
          deposit_amount: number | null
          discount: number | null
          id: number
          image: string | null
          last_http_status: number | null
          last_price_change_at: string | null
          major_unit: string | null
          name: string | null
          origin_id: number | null
          pack: string | null
          price: number | null
          price_change_pct: number | null
          price_drop_smart_score: number | null
          price_per_major_unit: number | null
          price_recommended: number | null
          price_stats_cv_ln_90d: number | null
          price_stats_obs_90d: number | null
          price_stats_updated_at: string | null
          priority: number | null
          priority_source: Database["public"]["Enums"]["priority_source_type"] | null
          priority_updated_at: string | null
          scraped_at: string | null
          search_vector: unknown
          trade_item_id: number | null
          updated_at: string | null
          url: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "store_products"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      show_limit: { Args: Record<PropertyKey, never>; Returns: number }
      show_trgm: { Args: { "": string }; Returns: string[] }
      suggest_product_successors: { Args: { p_limit?: number }; Returns: Json }
      unaccent: { Args: { "": string }; Returns: string }
      upsert_price_point:
        | {
            Args: {
              p_deposit_amount?: number
              p_discount: number
              p_price: number
              p_price_per_major_unit: number
              p_price_recommended: number
              p_store_product_id: number
              p_timestamp?: string
            }
            Returns: Json
          }
        | {
            Args: {
              p_discount: number
              p_price: number
              p_price_per_major_unit: number
              p_price_recommended: number
              p_store_product_id: number
              p_timestamp?: string
            }
            Returns: Json
          }
      store_product_relevance_inputs: {
        Args: Record<PropertyKey, never>
        Returns: {
          category_priority: number
          favorites: number
          fresh: boolean
          has_barcode: boolean
          manual_priority: number
          multi_chain: boolean
          store_product_id: number
          views_30d: number
        }[]
      }
      store_products_by_relevance: {
        Args: Record<PropertyKey, never>
        Returns: Database["public"]["Tables"]["store_products"]["Row"][]
        SetofOptions: {
          from: "*"
          to: "store_products"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      store_products_with_canonical_by_relevance: {
        Args: Record<PropertyKey, never>
        Returns: Database["public"]["Views"]["store_products_with_canonical"]["Row"][]
        SetofOptions: {
          from: "*"
          to: "store_products_with_canonical"
          isOneToOne: false
          isSetofReturn: true
        }
      }
    }
    Enums: {
      plan_tier: "free" | "plus"
      priority_source_type: "ai" | "manual" | "category_default" | "unmapped"
      user_role: "user" | "admin" | "reviewer"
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
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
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
  DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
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
  DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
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
      plan_tier: ["free", "plus"],
      priority_source_type: ["ai", "manual", "category_default", "unmapped"],
      user_role: ["user", "admin", "reviewer"],
    },
  },
} as const
