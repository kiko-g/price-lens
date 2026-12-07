import { ACTIVE_PRIORITIES, PRIORITY_REFRESH_HOURS } from "@/lib/business/priority"
import { DAILY_SCRAPE_BUDGET, LANE_SHARES } from "@/lib/business/scrape-budget"
import { StoreOrigin } from "@/lib/scrapers/types"

/** Stores the scheduler scrapes. Everything else keeps its last confirmed prices. */
export const SCRAPING_ORIGINS: readonly StoreOrigin[] = [StoreOrigin.Auchan, StoreOrigin.PingoDoce]

export const PAUSED_ORIGINS: readonly { originId: StoreOrigin; reason: string }[] = [
  { originId: StoreOrigin.Continente, reason: "Cloudflare has returned 403 to Vercel since 25 Nov 2026" },
]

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
