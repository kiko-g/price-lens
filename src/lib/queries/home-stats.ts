import "server-only"

import { createPublicClient } from "@/lib/supabase/public"
import { unstable_cache } from "next/cache"
import type { AnalyticsSnapshotData } from "@/types/analytics"

export type PerStoreStats = {
  originId: number
  name: string
  total: number
  available: number
  onDiscount: number
}

export type HomeStats = {
  totalProducts: number
  priceDropsToday: number
  productsOnDiscount: number
  totalSavingsEuros24h: number
  totalDiscountSavingsEuros: number
  freshWithin24h: number
  perStore: PerStoreStats[]
  computedAt: string | null
}

const FALLBACK: HomeStats = {
  totalProducts: 0,
  priceDropsToday: 0,
  productsOnDiscount: 0,
  totalSavingsEuros24h: 0,
  totalDiscountSavingsEuros: 0,
  freshWithin24h: 0,
  perStore: [],
  computedAt: null,
}

const readCached = unstable_cache(
  async () => {
    const supabase = createPublicClient()

    const { data, error } = await supabase
      .from("analytics_snapshots")
      .select(
        "computed_at, scrape_status:data->scrape_status, price_intelligence:data->price_intelligence, scrape_freshness:data->scrape_freshness, per_store:data->per_store",
      )
      .order("computed_at", { ascending: false })
      .limit(1)
      .abortSignal(AbortSignal.timeout(4500))
      .single()

    if (error || !data) {
      throw new Error(error?.message ?? "Missing analytics snapshot")
    }

    const snapshot = data as unknown as Pick<
      AnalyticsSnapshotData,
      "scrape_status" | "price_intelligence" | "scrape_freshness" | "per_store"
    >

    const perStore: PerStoreStats[] = (snapshot.per_store ?? []).map((s) => ({
      originId: s.origin_id,
      name: s.name,
      total: s.total,
      available: s.available,
      onDiscount: s.on_discount ?? 0,
    }))

    return {
      totalProducts: snapshot.scrape_status?.total ?? 0,
      priceDropsToday: snapshot.price_intelligence?.decreases_24h ?? 0,
      productsOnDiscount: snapshot.price_intelligence?.products_with_discount ?? 0,
      totalSavingsEuros24h: snapshot.price_intelligence?.total_savings_euros_24h ?? 0,
      totalDiscountSavingsEuros: snapshot.price_intelligence?.total_discount_savings_euros ?? 0,
      freshWithin24h: snapshot.scrape_freshness?.within_24h ?? 0,
      perStore,
      computedAt: data.computed_at ?? null,
    }
  },
  ["home-stats-v1"],
  { revalidate: 300 },
)

export async function getHomeStats(): Promise<HomeStats> {
  try {
    return await readCached()
  } catch (error) {
    console.error("Error in getHomeStats:", error)
    return FALLBACK
  }
}
