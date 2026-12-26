import { describe, expect, it } from "vitest"

import {
  parseDealMinDiscount,
  parseDealOrigin,
  parseDealSort,
  parsePositiveInt,
  toHomepageDrop,
  type DealMetrics,
  type HomepageDropRow,
} from "@/lib/business/deals"
import { buildDealsHref, parseDealsSearchParams } from "@/components/deals/deals-url"

function row(over: Partial<HomepageDropRow> = {}): HomepageDropRow {
  return {
    id: 42,
    name: "Leite Mimosa",
    brand: "Mimosa",
    image: "https://example.com/leite.jpg",
    origin_id: 1,
    price: 0.75,
    ...over,
  }
}

const deal = (over: Partial<DealMetrics> = {}): DealMetrics => ({
  storeProductId: 42,
  percent: 0.25,
  savings: 0.25,
  ...over,
})

describe("toHomepageDrop", () => {
  it("keeps a deal and the price before it", () => {
    expect(toHomepageDrop(row(), deal())).toMatchObject({
      id: 42,
      name: "Leite Mimosa",
      originId: 1,
      price: 0.75,
      priceBefore: 1,
      percent: 0.25,
      href: "/products/42-mimosa-leite-mimosa-1",
    })
  })

  it("hides the previous price when the saving is unknown", () => {
    expect(toHomepageDrop(row(), deal({ savings: 0 }))?.priceBefore).toBeNull()
  })

  it("skips rows that cannot be shown", () => {
    expect(toHomepageDrop(row({ image: null }), deal())).toBeNull()
    expect(toHomepageDrop(row({ price: 0 }), deal())).toBeNull()
    expect(toHomepageDrop(row({ origin_id: null }), deal())).toBeNull()
    expect(toHomepageDrop(row(), deal({ percent: 0 }))).toBeNull()
    expect(toHomepageDrop(row(), deal({ percent: 1 }))).toBeNull()
  })
})

describe("deal param parsers", () => {
  it("accepts only known sorts, discounts and chains", () => {
    expect(parseDealSort("savings")).toBe("savings")
    expect(parseDealSort("cheapest")).toBe("best")
    expect(parseDealSort(null)).toBe("best")
    expect(parseDealMinDiscount("20")).toBe(20)
    expect(parseDealMinDiscount("25")).toBeUndefined()
    expect(parseDealOrigin("1")).toBe(1)
    expect(parseDealOrigin("2,3")).toBe(2)
    expect(parseDealOrigin("99")).toBeUndefined()
    expect(parsePositiveInt("7")).toBe(7)
    expect(parsePositiveInt("0")).toBeUndefined()
    expect(parsePositiveInt("abc")).toBeUndefined()
  })
})

describe("deals URL state", () => {
  it("parses the query string with defaults", () => {
    expect(parseDealsSearchParams(new URLSearchParams("page=3&origin=1&category=7&min=30&sort=percent"))).toEqual({
      page: 3,
      origin: 1,
      category: 7,
      minDiscount: 30,
      sort: "percent",
    })
    expect(parseDealsSearchParams(new URLSearchParams(""))).toEqual({
      page: 1,
      origin: undefined,
      category: undefined,
      minDiscount: undefined,
      sort: "best",
    })
  })

  it("resets to page 1 when a filter changes", () => {
    const current = new URLSearchParams("page=4&origin=1")
    expect(buildDealsHref("/deals", current, { category: 7 })).toBe("/deals?origin=1&category=7")
    expect(buildDealsHref("/deals", current, { page: 5 })).toBe("/deals?page=5&origin=1")
  })

  it("drops default values from the URL", () => {
    const current = new URLSearchParams("sort=savings&min=20")
    expect(buildDealsHref("/deals", current, { sort: "best" })).toBe("/deals?min=20")
    expect(buildDealsHref("/deals", current, { minDiscount: null, sort: "best" })).toBe("/deals")
  })
})
