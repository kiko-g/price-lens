/**
 * RELEVANCE (0–100)
 *
 * One measure of how much a product matters to shoppers. Computed nightly in the database by
 * `compute_store_product_relevance` (see the store_product_relevance migration), which receives
 * RELEVANCE_WEIGHTS from the compute worker. `computeRelevance` mirrors the SQL `relevance_score`
 * so the weights can be unit-tested and explained in the admin UI; change both together.
 *
 * The scheduler turns relevance into refresh intervals in refresh-schedule.ts.
 */

export const RELEVANCE_WEIGHTS = {
  /** Scaled by the category default priority (0–5). */
  category: 35,
  /** Scaled by distinct users who favourited the product, capped at favoritesCap. */
  favorites: 20,
  favoritesCap: 3,
  /** Log-scaled product page views in the last 30 days, saturating at viewsCap. */
  views: 10,
  viewsCap: 20,
  /** Same barcode is sold by two or more chains. */
  multiChain: 15,
  barcode: 5,
  /** Has a price scraped in the last 30 days. */
  fresh: 15,
} as const

export type RelevanceWeights = { [K in keyof typeof RELEVANCE_WEIGHTS]: number }

export type RelevanceInputs = {
  categoryPriority: number | null
  favorites: number
  views30d: number
  multiChain: boolean
  hasBarcode: boolean
  fresh: boolean
  /** Priority an admin set by hand: 0 vetoes the product, 1–5 sets a floor. */
  manualPriority: number | null
}

/** The scheduler's top refresh tier (refresh-schedule.ts) starts at this score. */
export const RELEVANCE_DAILY_THRESHOLD = 70
/** Below this, a priority-5 product is flagged as a disagreement. */
export const RELEVANCE_LOW_THRESHOLD = 20

export const relevancePinFloor = (manualPriority: number): number => Math.max(0, 20 * manualPriority - 10)

export function computeRelevance(inputs: RelevanceInputs, weights: RelevanceWeights = RELEVANCE_WEIGHTS): number {
  if (inputs.manualPriority === 0) return 0

  const category = Math.min(Math.max(inputs.categoryPriority ?? 0, 0), 5) / 5
  const favorites = Math.min(inputs.favorites, weights.favoritesCap) / weights.favoritesCap
  const views = Math.min(1, Math.log(1 + inputs.views30d) / Math.log(1 + weights.viewsCap))

  const raw =
    weights.category * category +
    weights.favorites * favorites +
    weights.views * views +
    (inputs.multiChain ? weights.multiChain : 0) +
    (inputs.hasBarcode ? weights.barcode : 0) +
    (inputs.fresh ? weights.fresh : 0)

  const score = Math.min(100, Math.round(raw))
  return inputs.manualPriority === null ? score : Math.max(score, relevancePinFloor(inputs.manualPriority))
}

/** Matches `least(relevance / 10, 9)` in get_relevance_priority_comparison. */
export const relevanceBand = (relevance: number): number => Math.min(Math.floor(relevance / 10), 9)

export const relevanceBandLabel = (band: number): string => (band === 9 ? "90–100" : `${band * 10}–${band * 10 + 9}`)

export type RelevanceRun = {
  computed_at: string
  scored: number
  changed: number
  removed: number
  duration_ms: number
  weights: RelevanceWeights
}

export type RelevanceDisagreement = {
  id: number
  name: string | null
  origin_id: number | null
  priority: number | null
  relevance: number
  inputs: {
    categoryPriority: number | null
    favorites: number
    views30d: number
    multiChain: boolean
    hasBarcode: boolean
    fresh: boolean
    manualPriority: number | null
  }
}

export type RelevanceComparison = {
  available: number
  scored: number
  daily: { priority: number; relevance: number; both: number }
  matrix: { priority: number | null; band: number | null; count: number }[]
  priorityOnly: RelevanceDisagreement[]
  relevanceOnly: RelevanceDisagreement[]
}
