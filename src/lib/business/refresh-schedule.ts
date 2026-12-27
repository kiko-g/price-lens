/**
 * RELEVANCE-BASED REFRESH INTERVALS
 *
 * Category maintenance refreshes each available product on an interval set by its relevance tier,
 * shortened for volatile prices and lengthened for prices that never move. The database applies
 * the same rules in `relevance_refresh_hours` (relevance_refresh_schedule migration), which
 * receives REFRESH_SCHEDULE_POLICY from the scheduler; change both together.
 *
 * Every interval is then stretched by one factor until the schedule fits the scrape budget.
 * Priority intervals stay as the fallback while relevance is missing or stale.
 */
import { RELEVANCE_DAILY_THRESHOLD, RELEVANCE_WEIGHTS, type RelevanceRun } from "@/lib/business/relevance"

export const REFRESH_SCHEDULE_POLICY = {
  /**
   * Highest matching tier wins. Below 30 (category priority 1 or less, nothing else going for it) a
   * product is refreshed only on demand or by healing, as priority 1 was.
   */
  tiers: [
    { minRelevance: RELEVANCE_DAILY_THRESHOLD, hours: 24 },
    { minRelevance: 50, hours: 48 },
    { minRelevance: 30, hours: 96 },
  ],
  /** Interval multiplier for a price that did not move in 90 days (coefficient of variation 0). */
  stableFactor: 1.5,
  /** Interval multiplier once the coefficient of variation reaches saturationCv. */
  volatileFactor: 2 / 3,
  saturationCv: 0.12,
  /**
   * Added back to products that are not fresh, so tiers ignore freshness. Otherwise a tier whose
   * stretched interval exceeds the 30-day freshness window would lose the bonus and drop out.
   */
  freshBonus: RELEVANCE_WEIGHTS.fresh,
} as const

export type RefreshSchedulePolicy = {
  tiers: readonly { minRelevance: number; hours: number }[]
  stableFactor: number
  volatileFactor: number
  saturationCv: number
  freshBonus: number
}

/** The nightly run is daily; a missed night is tolerated, two are not. */
export const RELEVANCE_STALE_HOURS = 36

/** Relevance as if the product were fresh; tiers are matched on this. */
export function schedulingRelevance(
  relevance: number,
  fresh: boolean,
  policy: RefreshSchedulePolicy = REFRESH_SCHEDULE_POLICY,
): number {
  return Math.min(100, relevance + (fresh ? 0 : policy.freshBonus))
}

export function relevanceBaseHours(
  relevance: number,
  policy: RefreshSchedulePolicy = REFRESH_SCHEDULE_POLICY,
): number | null {
  const tier = [...policy.tiers]
    .sort((a, b) => b.minRelevance - a.minRelevance)
    .find((t) => relevance >= t.minRelevance)
  return tier?.hours ?? null
}

/** 1 when volatility is unknown; otherwise linear from stableFactor (cv 0) to volatileFactor (cv ≥ saturationCv). */
export function volatilityFactor(
  cv: number | null | undefined,
  policy: RefreshSchedulePolicy = REFRESH_SCHEDULE_POLICY,
): number {
  if (cv == null || !Number.isFinite(cv) || cv < 0) return 1
  const t = Math.min(1, cv / policy.saturationCv)
  return policy.stableFactor + (policy.volatileFactor - policy.stableFactor) * t
}

export function relevanceRefreshHours(
  relevance: number,
  cv: number | null | undefined,
  policy: RefreshSchedulePolicy = REFRESH_SCHEDULE_POLICY,
): number | null {
  const base = relevanceBaseHours(relevance, policy)
  return base === null ? null : base * volatilityFactor(cv, policy)
}

export type RefreshSource = "relevance" | "priority"

/** Why the scheduler fell back to priority, or null when relevance can drive it. */
export function relevanceFallbackReason(lastRun: RelevanceRun | null, now: Date): string | null {
  if (!lastRun) return "relevance has never been computed"
  const computedAt = new Date(lastRun.computed_at).getTime()
  if (!Number.isFinite(computedAt)) return "relevance run has no valid timestamp"
  const ageHours = (now.getTime() - computedAt) / (60 * 60 * 1000)
  if (ageHours > RELEVANCE_STALE_HOURS) return `relevance is ${Math.round(ageHours)}h old`
  if (lastRun.scored === 0) return "relevance scored no products"
  return null
}
