import { ACTIVE_PRIORITIES, PRIORITY_REFRESH_HOURS } from "@/lib/business/priority"
import { DAILY_SCRAPE_BUDGET, LANE_SHARES } from "@/lib/business/scrape-budget"
import { StoreOrigin } from "@/lib/scrapers/types"

/** Stores the scheduler scrapes fully. */
export const SCRAPING_ORIGINS: readonly StoreOrigin[] = [StoreOrigin.Auchan, StoreOrigin.PingoDoce]

/**
 * Stores scraped only for demand products, a few per run, and skipped entirely for
 * `BLOCK_COOLDOWN_HOURS` after any 403. Their other products keep the last confirmed prices.
 */
export const LIMITED_ORIGINS: readonly { originId: StoreOrigin; reason: string }[] = [
  { originId: StoreOrigin.Continente, reason: "Cloudflare blocked Vercel from 20–25 Nov 2026" },
]

export const LIMITED_ORIGIN_MAX_PER_RUN = 5
export const BLOCK_COOLDOWN_HOURS = 24

/** Favorited, recently viewed, and homepage-drop products refresh at this cadence. */
export const DEMAND_REFRESH_HOURS = 24

/** Keeps PostgREST `in` filters on demand IDs well under URL length limits. */
export const MAX_DEMAND_IDS_PER_QUERY = 300

/** Headroom for retries so a full budget does not leave products permanently overdue. */
const TARGET_UTILIZATION = 0.9

export type RefreshPolicy = {
  /** Effective refresh interval per active priority, in hours. */
  refreshHours: Record<number, number>
  /** How many times longer than `PRIORITY_REFRESH_HOURS` each interval is. 1 means no stretch. */
  stretchFactor: number
  /** Daily scrapes the unstretched intervals would need. */
  requiredDailyScrapes: number
  /** Daily scrapes left for category maintenance after demand products. */
  maintenanceCapacity: number
}

export function getDailyScrapeCapacity(): number {
  return DAILY_SCRAPE_BUDGET * LANE_SHARES.sla
}

/**
 * Stretch every priority's refresh interval by the same factor until category
 * maintenance fits the budget left after demand products.
 */
export function computeRefreshPolicy(
  countsByPriority: Record<number, number>,
  demandCount: number,
  dailyCapacity: number = getDailyScrapeCapacity(),
): RefreshPolicy {
  let requiredDailyScrapes = 0
  for (const priority of ACTIVE_PRIORITIES) {
    const baseHours = PRIORITY_REFRESH_HOURS[priority]
    if (!baseHours) continue
    requiredDailyScrapes += ((countsByPriority[priority] ?? 0) * 24) / baseHours
  }

  const demandDailyScrapes = (demandCount * 24) / DEMAND_REFRESH_HOURS
  const maintenanceCapacity = Math.max(1, (dailyCapacity - demandDailyScrapes) * TARGET_UTILIZATION)
  const stretchFactor = Math.max(1, requiredDailyScrapes / maintenanceCapacity)

  const refreshHours: Record<number, number> = {}
  for (const priority of ACTIVE_PRIORITIES) {
    const baseHours = PRIORITY_REFRESH_HOURS[priority]
    if (!baseHours) continue
    refreshHours[priority] = Math.ceil(baseHours * stretchFactor)
  }

  return {
    refreshHours,
    stretchFactor,
    requiredDailyScrapes: Math.ceil(requiredDailyScrapes),
    maintenanceCapacity: Math.floor(maintenanceCapacity),
  }
}
