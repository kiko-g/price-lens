import "server-only"

import { unstable_cache } from "next/cache"

import { createClient } from "@/lib/supabase/server"
import { createPublicClient } from "@/lib/supabase/public"
import type { SupabaseClient } from "@supabase/supabase-js"
import type { StoreProductWithMeta } from "@/lib/queries/store-products/types"
import type { Database } from "@/types/supabase"
import { DEFAULT_DEALS_PAGE_LIMIT, MAX_DEALS_PAGE_LIMIT } from "@/lib/queries/deals-constants"
import type { DealsFeedPagination, DealsFeedResult, QueryDealsFeedParams } from "@/lib/queries/deals-feed.types"
import {
  toHomepageDrop,
  type DealCategoryCount,
  type DealMetrics,
  type DealSort,
  type HomepageDrop,
} from "@/lib/business/deals"

type DealsClient = SupabaseClient<Database>

const SUPABASE_QUERY_TIMEOUT_MS = parseInt(process.env.SUPABASE_QUERY_TIMEOUT_MS || "15000", 10)

/** Same column projection as store product listings so cards and favorites augmentation stay compatible */
const DEAL_FEED_COLUMNS = [
  "id",
  "origin_id",
  "url",
  "name",
  "brand",
  "barcode",
  "pack",
  "price",
  "price_recommended",
  "price_per_major_unit",
  "major_unit",
  "discount",
  "image",
  "category",
  "category_2",
  "category_3",
  "priority",
  "priority_source",
  "priority_updated_at",
  "available",
  "updated_at",
  "price_change_pct",
  "last_price_change_at",
  "price_stats_obs_90d",
  "price_stats_cv_ln_90d",
  "price_drop_smart_score",
  "price_stats_updated_at",
].join(", ")

type RankParams = {
  originId?: number
  categoryId?: number
  minDiscount?: number
  sort?: DealSort
  limit: number
  offset: number
}

async function rankDeals(supabase: DealsClient, params: RankParams): Promise<DealMetrics[]> {
  const { data, error } = await supabase
    .rpc("get_deals_feed", {
      p_origin_id: params.originId,
      p_category_id: params.categoryId,
      p_min_discount: params.minDiscount != null ? params.minDiscount / 100 : undefined,
      p_sort: params.sort ?? "best",
      p_limit: params.limit,
      p_offset: params.offset,
    })
    .abortSignal(AbortSignal.timeout(SUPABASE_QUERY_TIMEOUT_MS))

  if (error) throw new Error(`get_deals_feed failed: ${error.message}`)
  return (data ?? []).map((row) => ({
    storeProductId: row.store_product_id,
    percent: Number(row.deal_percent),
    savings: Number(row.deal_savings),
  }))
}

/** Loads rows by id and returns them in the order of `ids`. */
async function loadInOrder<T extends { id: number }>(
  supabase: DealsClient,
  ids: number[],
  columns: string,
): Promise<T[]> {
  if (ids.length === 0) return []
  const { data, error } = await supabase
    .from("store_products")
    .select(columns)
    .in("id", ids)
    .abortSignal(AbortSignal.timeout(SUPABASE_QUERY_TIMEOUT_MS))
  if (error) throw new Error(`deal rows lookup failed: ${error.message}`)

  const byId = new Map(((data ?? []) as unknown as T[]).map((row) => [row.id, row]))
  return ids.flatMap((id) => byId.get(id) ?? [])
}

function emptyPagination(page: number, limit: number): DealsFeedPagination {
  return { page, limit, totalCount: null, totalPages: null, hasNextPage: false, hasPreviousPage: page > 1 }
}

/** Ranked deals page, paginated with limit+1 (no COUNT). */
export async function queryDealsFeed(
  params: QueryDealsFeedParams = {},
  client?: DealsClient,
): Promise<DealsFeedResult> {
  const supabase: DealsClient = client ?? createClient()

  const page = Math.max(1, params.page ?? 1)
  const limit = Math.min(MAX_DEALS_PAGE_LIMIT, Math.max(1, params.limit ?? DEFAULT_DEALS_PAGE_LIMIT))

  try {
    const deals = await rankDeals(supabase, { ...params, limit: limit + 1, offset: (page - 1) * limit })
    const hasNextPage = deals.length > limit
    const ids = deals.slice(0, limit).map((deal) => deal.storeProductId)
    const data = await loadInOrder<StoreProductWithMeta>(supabase, ids, DEAL_FEED_COLUMNS)

    return {
      data,
      pagination: { page, limit, totalCount: null, totalPages: null, hasNextPage, hasPreviousPage: page > 1 },
      error: null,
    }
  } catch (error) {
    console.error("[queryDealsFeed] failed:", error)
    return {
      data: [],
      pagination: emptyPagination(page, limit),
      error: { message: error instanceof Error ? error.message : "Unknown error" },
    }
  }
}

export async function queryDealCategoryCounts(
  params: { originId?: number; minDiscount?: number },
  client?: DealsClient,
): Promise<DealCategoryCount[]> {
  const supabase: DealsClient = client ?? createClient()
  const { data, error } = await supabase
    .rpc("get_deal_category_counts", {
      p_origin_id: params.originId,
      p_min_discount: params.minDiscount != null ? params.minDiscount / 100 : undefined,
    })
    .abortSignal(AbortSignal.timeout(SUPABASE_QUERY_TIMEOUT_MS))
  if (error) throw new Error(`get_deal_category_counts failed: ${error.message}`)
  return (data ?? []).map((row) => ({ categoryId: row.category_id, name: row.name, deals: row.deals }))
}

export const HOMEPAGE_DROP_LIMIT = 8
/** Extra candidates so rows without an image can be skipped and the grid still fills. */
const HOMEPAGE_DROP_CANDIDATES = 24
const HOMEPAGE_DROP_MIN_DISCOUNT = 10

/** The top of the deals feed, as shown on the home page. */
const readHomepageDrops = unstable_cache(
  async () => {
    const supabase = createPublicClient()
    const deals = await rankDeals(supabase, {
      minDiscount: HOMEPAGE_DROP_MIN_DISCOUNT,
      sort: "best",
      limit: HOMEPAGE_DROP_CANDIDATES,
      offset: 0,
    })
    const rows = await loadInOrder<{
      id: number
      name: string | null
      brand: string | null
      image: string | null
      origin_id: number | null
      price: number | null
    }>(
      supabase,
      deals.map((deal) => deal.storeProductId),
      "id, name, brand, image, origin_id, price",
    )
    const dealById = new Map(deals.map((deal) => [deal.storeProductId, deal]))

    const drops: HomepageDrop[] = []
    for (const row of rows) {
      const deal = dealById.get(row.id)
      const drop = deal ? toHomepageDrop(row, deal) : null
      if (!drop) continue
      drops.push(drop)
      if (drops.length === HOMEPAGE_DROP_LIMIT) break
    }
    return drops
  },
  ["home-drops-v2"],
  { revalidate: 300 },
)

export async function getHomepageDrops(): Promise<HomepageDrop[]> {
  try {
    return await readHomepageDrops()
  } catch (error) {
    console.error("[getHomepageDrops] failed:", error)
    return []
  }
}
