import type { SupabaseClient } from "@supabase/supabase-js"
import { ACTIVE_PRIORITIES } from "@/lib/business/priority"
import {
  BLOCK_COOLDOWN_HOURS,
  computeRefreshPolicy,
  LIMITED_ORIGINS,
  SCRAPING_ORIGINS,
  type RefreshPolicy,
} from "@/lib/business/scrape-policy"
import { getHomepageDrops } from "@/lib/queries/homepage-drops"
import type { Database } from "@/types/supabase"

const PAGE_SIZE = 900
const RECENT_VIEW_DAYS = 30

export async function fetchAllFavoriteProductIds(supabase: SupabaseClient<Database>): Promise<number[]> {
  const ids: number[] = []
  let lastId = 0

  while (true) {
    const { data, error } = await supabase
      .from("user_favorites")
      .select("id, store_product_id")
      .gt("id", lastId)
      .order("id")
      .limit(PAGE_SIZE)

    if (error) {
      console.error("[ScrapeCoverage] Failed to paginate user_favorites:", error)
      break
    }
    if (!data?.length) break

    ids.push(...data.map((row) => row.store_product_id))
    lastId = data[data.length - 1]!.id
    if (data.length < PAGE_SIZE) break
  }

  return [...new Set(ids)]
}

async function fetchRecentlyViewedProductIds(supabase: SupabaseClient<Database>, now: Date): Promise<number[]> {
  const since = new Date(now.getTime() - RECENT_VIEW_DAYS * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)

  // product_views exists in production but is not yet in generated Database types
  const { data, error } = await (supabase as SupabaseClient)
    .from("product_views")
    .select("store_product_id")
    .gte("view_date", since)
    .order("view_date", { ascending: false })
    .limit(PAGE_SIZE)

  if (error) {
    console.error("[ScrapeCoverage] Failed to fetch product_views:", error)
    return []
  }

  return [...new Set((data ?? []).map((row: { store_product_id: number }) => row.store_product_id))]
}

/** Products someone favorited, viewed in the last 30 days, or sees on the homepage. */
export async function fetchDemandProductIds(supabase: SupabaseClient<Database>, now: Date): Promise<number[]> {
  const [favorites, viewed, drops] = await Promise.all([
    fetchAllFavoriteProductIds(supabase),
    fetchRecentlyViewedProductIds(supabase, now),
    getHomepageDrops(),
  ])
  return [...new Set([...favorites, ...viewed, ...drops.map((drop) => drop.id)])]
}

/** Available products per active priority across the stores currently being scraped. */
export async function fetchTrackedCountsByPriority(supabase: SupabaseClient<Database>): Promise<Record<number, number>> {
  const entries = await Promise.all(
    ACTIVE_PRIORITIES.map(async (priority) => {
      const { count, error } = await supabase
        .from("store_products")
        .select("id", { count: "exact", head: true })
        .in("origin_id", [...SCRAPING_ORIGINS])
        .eq("available", true)
        .eq("priority", priority)
        .not("url", "is", null)

      if (error) {
        throw new Error(`Failed to count P${priority} products: ${error.message || error.code}`)
      }
      return [priority, count ?? 0] as const
    }),
  )
  return Object.fromEntries(entries)
}

/**
 * Limited stores that answered 403 within the cooldown. A failed lookup counts as
 * blocked so an outage in this check can never turn into a burst of requests.
 */
export async function fetchBlockedLimitedOrigins(supabase: SupabaseClient<Database>, now: Date): Promise<number[]> {
  const cutoff = new Date(now.getTime() - BLOCK_COOLDOWN_HOURS * 60 * 60 * 1000).toISOString()

  const blocked = await Promise.all(
    LIMITED_ORIGINS.map(async ({ originId }) => {
      const { count, error } = await supabase
        .from("store_products")
        .select("id", { count: "exact", head: true })
        .eq("origin_id", originId)
        .eq("last_http_status", 403)
        .gte("scraped_at", cutoff)

      if (error) {
        console.error(`[ScrapeCoverage] 403 lookup failed for origin ${originId}, treating as blocked:`, error)
        return originId
      }
      return (count ?? 0) > 0 ? originId : null
    }),
  )
  return blocked.filter((id): id is number => id !== null)
}

export type ScrapeCoverage = {
  policy: RefreshPolicy
  countsByPriority: Record<number, number>
  demandIds: number[]
}

export async function resolveScrapeCoverage(supabase: SupabaseClient<Database>, now: Date): Promise<ScrapeCoverage> {
  const [countsByPriority, demandIds] = await Promise.all([
    fetchTrackedCountsByPriority(supabase),
    fetchDemandProductIds(supabase, now),
  ])
  return {
    policy: computeRefreshPolicy(countsByPriority, demandIds.length),
    countsByPriority,
    demandIds,
  }
}
