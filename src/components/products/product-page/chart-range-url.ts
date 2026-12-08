import type { DateRange } from "@/types/business"

export const DEFAULT_PRODUCT_CHART_RANGE = "1M" satisfies DateRange

/** Shareable chart range. The default month stays off the query string. */
export function productChartRangeHref(currentHref: string, range: DateRange): string {
  const url = new URL(currentHref)
  if (range === DEFAULT_PRODUCT_CHART_RANGE) url.searchParams.delete("range")
  else url.searchParams.set("range", range)
  return `${url.pathname}${url.search}${url.hash}`
}

/**
 * Record the selected range on the current URL.
 * Next.js replaces `history.pushState` and `history.replaceState` and treats
 * those calls as navigations, which re-render the product page and scroll it
 * to the top. The chart already keeps the range in its own state, so this
 * writes the URL through the unpatched method and leaves Next's history state
 * in place. A refresh still opens on the same range.
 */
export function syncProductChartRangeUrl(range: DateRange): void {
  const next = productChartRangeHref(window.location.href, range)
  History.prototype.replaceState.call(window.history, window.history.state, "", next)
}
