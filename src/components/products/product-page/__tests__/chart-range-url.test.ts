/**
 * @vitest-environment jsdom
 */
import { afterEach, describe, expect, it, vi } from "vitest"

import { syncProductChartRangeUrl } from "@/components/products/product-page/chart-range-url"

describe("syncProductChartRangeUrl", () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it("keeps the chart range in the query without a Next.js history navigation", () => {
    const nextState = { __NA: true, __PRIVATE_NEXTJS_INTERNALS_TREE: ["product"] }
    window.history.replaceState(nextState, "", "/products/12-leite?foo=1")
    const patchedPush = vi.fn()
    const patchedReplace = vi.fn()
    window.history.pushState = patchedPush
    window.history.replaceState = patchedReplace

    syncProductChartRangeUrl("6M")

    expect(patchedPush).not.toHaveBeenCalled()
    expect(patchedReplace).not.toHaveBeenCalled()
    expect(window.location.pathname).toBe("/products/12-leite")
    expect(window.location.search).toBe("?foo=1&range=6M")
    expect(window.history.state).toEqual(nextState)
  })

  it("removes the range param when the chart returns to the default month", () => {
    window.history.replaceState({ __NA: true }, "", "/products/12-leite?range=6M&foo=1")
    window.history.pushState = vi.fn()
    window.history.replaceState = vi.fn()

    syncProductChartRangeUrl("1M")

    expect(window.history.pushState).not.toHaveBeenCalled()
    expect(window.history.replaceState).not.toHaveBeenCalled()
    expect(window.location.search).toBe("?foo=1")
  })
})
