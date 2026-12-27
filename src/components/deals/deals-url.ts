import {
  parseDealMinDiscount,
  parseDealOrigin,
  parseDealSort,
  parsePositiveInt,
  type DealMinDiscount,
  type DealSort,
} from "@/lib/business/deals"

export type DealsUrlState = {
  page: number
  origin?: number
  category?: number
  minDiscount?: DealMinDiscount
  sort: DealSort
}

export type DealsUrlUpdates = {
  page?: number
  origin?: number | null
  category?: number | null
  minDiscount?: number | null
  sort?: DealSort
}

export function parseDealsSearchParams(searchParams: URLSearchParams): DealsUrlState {
  return {
    page: parsePositiveInt(searchParams.get("page")) ?? 1,
    origin: parseDealOrigin(searchParams.get("origin")),
    category: parsePositiveInt(searchParams.get("category")),
    minDiscount: parseDealMinDiscount(searchParams.get("min")),
    sort: parseDealSort(searchParams.get("sort")),
  }
}

/** Applies updates to the current query string. Any filter change sends the user back to page 1. */
export function buildDealsHref(pathname: string, current: URLSearchParams, updates: DealsUrlUpdates): string {
  const p = new URLSearchParams(current.toString())
  const setOrDelete = (key: string, value: number | string | null | undefined) => {
    if (value == null) p.delete(key)
    else p.set(key, String(value))
  }

  const filterChanged =
    updates.origin !== undefined ||
    updates.category !== undefined ||
    updates.minDiscount !== undefined ||
    updates.sort !== undefined
  const page = filterChanged ? 1 : updates.page
  if (page !== undefined) setOrDelete("page", page > 1 ? page : null)

  if (updates.origin !== undefined) setOrDelete("origin", updates.origin)
  if (updates.category !== undefined) setOrDelete("category", updates.category)
  if (updates.minDiscount !== undefined) setOrDelete("min", updates.minDiscount)
  if (updates.sort !== undefined) setOrDelete("sort", updates.sort === "best" ? null : updates.sort)

  const qs = p.toString()
  return qs ? `${pathname}?${qs}` : pathname
}
