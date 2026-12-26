import { generateProductSlug } from "@/lib/business/product"
import { SupermarketChain } from "@/types/business"

/**
 * DEALS
 *
 * One definition shared by /deals and the home page drops, computed by the `current_deals` SQL
 * function (see the deals_feed migration). A deal is a plausible price drop in the last
 * DEAL_DROP_WINDOW_DAYS, or a shelf discount whose price changed in the last
 * DEAL_DISCOUNT_WINDOW_DAYS. Keep these numbers in sync with the SQL.
 */
export const DEAL_DROP_WINDOW_DAYS = 14
export const DEAL_DISCOUNT_WINDOW_DAYS = 30

export const DEAL_SORTS = ["best", "savings", "percent"] as const
export type DealSort = (typeof DEAL_SORTS)[number]

export const parseDealSort = (raw: string | null | undefined): DealSort =>
  DEAL_SORTS.includes(raw as DealSort) ? (raw as DealSort) : "best"

export const DEAL_ORIGINS = [SupermarketChain.Continente, SupermarketChain.Auchan, SupermarketChain.PingoDoce] as const

export const parseDealOrigin = (raw: string | null | undefined): number | undefined => {
  const n = parseInt(raw?.trim().split(",")[0] ?? "", 10)
  return DEAL_ORIGINS.includes(n as (typeof DEAL_ORIGINS)[number]) ? n : undefined
}

/** Minimum-discount filter options, in whole percent. */
export const DEAL_MIN_DISCOUNT_OPTIONS = [10, 20, 30, 50] as const
export type DealMinDiscount = (typeof DEAL_MIN_DISCOUNT_OPTIONS)[number]

export const parseDealMinDiscount = (raw: string | null | undefined): DealMinDiscount | undefined => {
  const n = raw ? parseInt(raw, 10) : NaN
  return DEAL_MIN_DISCOUNT_OPTIONS.includes(n as DealMinDiscount) ? (n as DealMinDiscount) : undefined
}

export const parsePositiveInt = (raw: string | null | undefined): number | undefined => {
  const n = raw ? parseInt(raw, 10) : NaN
  return Number.isInteger(n) && n > 0 ? n : undefined
}

/** One row of `get_deals_feed`. Percent is a ratio (0.25 = 25%), savings are euros. */
export type DealMetrics = {
  storeProductId: number
  percent: number
  savings: number
}

export type DealCategoryCount = {
  categoryId: number
  name: string
  deals: number
}

export type HomepageDrop = {
  id: number
  name: string
  image: string
  href: string
  originId: number
  price: number
  /** Price before the deal. Absent when the saving is unknown. */
  priceBefore: number | null
  /** Decimal ratio, e.g. 0.25 for 25% off. */
  percent: number
}

export type HomepageDropRow = {
  id: number
  name: string | null
  brand: string | null
  image: string | null
  origin_id: number | null
  price: number | null
}

export function toHomepageDrop(row: HomepageDropRow, deal: DealMetrics): HomepageDrop | null {
  if (!row.name || !row.image || row.origin_id == null) return null
  if (row.price == null || row.price <= 0) return null
  if (!(deal.percent > 0 && deal.percent < 1)) return null

  return {
    id: row.id,
    name: row.name,
    image: row.image,
    href: `/products/${row.id}-${generateProductSlug(row)}`,
    originId: row.origin_id,
    price: row.price,
    priceBefore: deal.savings > 0 ? row.price + deal.savings : null,
    percent: deal.percent,
  }
}
