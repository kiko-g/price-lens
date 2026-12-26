import { StaticImageData } from "next/image"
import type { Database, Tables } from "@/types/supabase"

export interface BasketProduct {
  name_en: string
  name_pt: string
  quantity: string
  category: BasketProductCategory
  image?: StaticImageData
}

export type BasketProductCategory = "meat" | "seafood" | "vegetables" | "fruits" | "dairy" | "grocery" | "other"

export const BasketCategoryLabels: Record<BasketProductCategory, { en: string; pt: string }> = {
  meat: { en: "Meat & Poultry", pt: "Carne & Aves" },
  seafood: { en: "Seafood", pt: "Peixe & Marisco" },
  vegetables: { en: "Vegetables", pt: "Legumes" },
  fruits: { en: "Fruits", pt: "Frutas" },
  dairy: { en: "Dairy and Eggs", pt: "Laticínios e Ovos" },
  grocery: { en: "Grocery", pt: "Mercearia" },
  other: { en: "Other", pt: "Outros" },
}

export interface ProductChartEntry {
  date: string
  rawDate: string
  /** UTC midnight ms for calendar day of rawDate — used for time-proportional X-axis */
  timeMs: number
  price: number
  "price-recommended": number
  "price-per-major-unit": number
  discount: number
}

export interface NavigationItem {
  href: string
  label: string
  shownOnDesktop?: boolean
  shownOnMobile?: boolean
  icon?: React.ElementType
}

export interface Pagination {
  page: number
  limit: number
  total: number
  totalPages: number
}

// Database types
export interface Supermarket {
  id: number
  name: string
}

export type PrioritySource = "ai" | "manual" | "category_default" | "unmapped"

export interface StoreProduct {
  id: number
  origin_id: number
  url: string
  name: string
  brand: string | null
  barcode: string | null
  pack: string | null
  price: number
  price_recommended: number | null
  price_per_major_unit: number | null
  major_unit: string | null
  discount: number | null
  /** Volta/SDR refundable deposit in EUR; null = unknown or not applicable */
  deposit_amount?: number | null
  image: string | null
  category: string | null
  category_2: string | null
  category_3: string | null
  priority: number | null
  priority_updated_at: string | null
  priority_source: PrioritySource | null
  available: boolean
  created_at: string
  updated_at: string
  scraped_at?: string | null
  last_http_status?: number | null
  is_favorited?: boolean
  canonical_category_id?: number | null
  canonical_category_name?: string | null
  canonical_level?: number | null
  canonical_parent_id?: number | null
  canonical_category_name_2?: string | null
  canonical_parent_id_2?: number | null
  canonical_category_name_3?: string | null
  trade_item_id?: number | null
  canonical_product_id?: number | null
  price_change_pct?: number | null
  last_price_change_at?: string | null
  price_stats_obs_90d?: number | null
  price_stats_cv_ln_90d?: number | null
  price_stats_updated_at?: string | null
  price_drop_smart_score?: number | null
}

export interface StoreProductWithSimilarity extends StoreProduct {
  similarity_score: number
  similarity_factors: string[]
}

export interface Price {
  id?: number
  store_product_id: number | null
  price: number | null
  price_recommended: number | null
  price_per_major_unit: number | null
  discount: number | null
  deposit_amount?: number | null
  valid_from: string | null
  valid_to: string | null
  created_at: string | null
  updated_at: string | null
}

export interface PricePoint {
  price: number
  price_recommended: number
  price_per_major_unit: number
  discount: number
  frequencyRatio: number
  averageDurationDays: number
  totalDuration: number
  occurrences: number
}

export interface PriceAnalytics {
  pricePoints: PricePoint[] | null
  mostCommon: PricePoint | null
  floor: number
  ceiling: number
  variations: {
    price: number
    priceRecommended: number
    pricePerMajorUnit: number
    discount: number
  }
  dateRange: {
    minDate: string | null
    maxDate: string | null
    daysBetween: number
  }
}

export interface PricesWithAnalytics {
  prices: Price[]
  analytics: PriceAnalytics
}

export interface UserFavorite {
  id: number
  user_id: string
  store_product_id: number
  created_at: string
}

export type UserRole = Database["public"]["Enums"]["user_role"]

export type Profile = Pick<
  Tables<"profiles">,
  "id" | "full_name" | "avatar_url" | "role" | "updated_at" | "preferred_origin_ids"
>

// ============================================================================
// Canonical Categories - Category Normalization System
// ============================================================================

export interface CanonicalCategory {
  id: number
  name: string
  parent_id: number | null
  level: 1 | 2 | 3
  tracked: boolean
  default_priority: number
  created_at: string
  updated_at: string
  children?: CanonicalCategory[]
}

export interface CategoryMapping {
  id: number
  origin_id: number
  store_category: string
  store_category_2: string | null
  store_category_3: string | null
  canonical_category_id: number
  created_at: string
  updated_at: string
  canonical_category?: CanonicalCategory
}

export interface StoreCategoryTuple {
  origin_id: number
  origin_name?: string
  store_category: string
  store_category_2: string | null
  store_category_3: string | null
  product_count: number
  is_mapped: boolean
  mapping_id?: number
  canonical_category_id?: number
  canonical_category?: CanonicalCategory
}

export interface CategoryMappingStats {
  origin_id: number
  origin_name: string
  total_tuples: number
  mapped_tuples: number
  unmapped_tuples: number
  total_products: number
  mapped_products: number
  coverage_percentage: number
}

export interface CreateCanonicalCategoryInput {
  name: string
  parent_id?: number | null
  level: 1 | 2 | 3
}

export interface UpdateCanonicalCategoryInput {
  name?: string
  parent_id?: number | null
  tracked?: boolean
  default_priority?: number
}

export interface CreateCategoryMappingInput {
  origin_id: number
  store_category: string
  store_category_2?: string | null
  store_category_3?: string | null
  canonical_category_id: number
}

export interface BulkCreateCategoryMappingInput {
  mappings: CreateCategoryMappingInput[]
}

// ============================================================================
// Canonical Products - Cross-barcode product normalization
// ============================================================================

export interface CanonicalProduct {
  id: number
  name: string
  brand: string | null
  volume_value: number | null
  volume_unit: string | null
  source: "auto" | "manual"
  created_at: string
  updated_at: string
}

export type GtinFormat = "ean13" | "ean8" | "gtin14" | "upca"

export interface TradeItem {
  id: number
  gtin: string
  gtin_format: GtinFormat
  gs1_prefix: string | null
  canonical_product_id: number | null
  off_product_name: string | null
  source: "scraped" | "manual"
  created_at: string
  updated_at: string
}
