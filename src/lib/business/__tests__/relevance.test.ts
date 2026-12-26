import { describe, expect, it } from "vitest"

import {
  RELEVANCE_WEIGHTS,
  computeRelevance,
  relevanceBand,
  relevanceBandLabel,
  relevancePinFloor,
  type RelevanceInputs,
} from "@/lib/business/relevance"

const none: RelevanceInputs = {
  categoryPriority: null,
  favorites: 0,
  views30d: 0,
  multiChain: false,
  hasBarcode: false,
  fresh: false,
  manualPriority: null,
}

const everything: RelevanceInputs = {
  categoryPriority: 5,
  favorites: 10,
  views30d: 500,
  multiChain: true,
  hasBarcode: true,
  fresh: true,
  manualPriority: null,
}

describe("RELEVANCE_WEIGHTS", () => {
  it("component weights add up to 100", () => {
    const { category, favorites, views, multiChain, barcode, fresh } = RELEVANCE_WEIGHTS
    expect(category + favorites + views + multiChain + barcode + fresh).toBe(100)
  })

  it("category is the single largest input", () => {
    const { category, ...rest } = RELEVANCE_WEIGHTS
    const others = [rest.favorites, rest.views, rest.multiChain, rest.barcode, rest.fresh]
    expect(Math.max(...others)).toBeLessThan(category)
  })
})

describe("computeRelevance", () => {
  it("scores 0 with no signals and 100 with every signal saturated", () => {
    expect(computeRelevance(none)).toBe(0)
    expect(computeRelevance(everything)).toBe(100)
  })

  it("scales category linearly over the 0–5 default priority", () => {
    expect(computeRelevance({ ...none, categoryPriority: 5 })).toBe(35)
    expect(computeRelevance({ ...none, categoryPriority: 3 })).toBe(21)
    expect(computeRelevance({ ...none, categoryPriority: 9 })).toBe(35)
    expect(computeRelevance({ ...none, categoryPriority: -1 })).toBe(0)
  })

  it("caps favourites at three users", () => {
    expect(computeRelevance({ ...none, favorites: 1 })).toBe(7)
    expect(computeRelevance({ ...none, favorites: 3 })).toBe(20)
    expect(computeRelevance({ ...none, favorites: 300 })).toBe(20)
  })

  it("log-scales views so the first few count most and saturate at the cap", () => {
    const one = computeRelevance({ ...none, views30d: 1 })
    const five = computeRelevance({ ...none, views30d: 5 })
    expect(one).toBeGreaterThan(0)
    expect(five).toBeLessThan(one * 5)
    expect(computeRelevance({ ...none, views30d: 20 })).toBe(10)
    expect(computeRelevance({ ...none, views30d: 10_000 })).toBe(10)
  })

  it("adds the flat bonuses", () => {
    expect(computeRelevance({ ...none, multiChain: true })).toBe(15)
    expect(computeRelevance({ ...none, hasBarcode: true })).toBe(5)
    expect(computeRelevance({ ...none, fresh: true })).toBe(15)
  })

  it("never decreases when a signal is added", () => {
    const base = { ...none, categoryPriority: 2, hasBarcode: true }
    const baseScore = computeRelevance(base)
    const additions: Partial<RelevanceInputs>[] = [
      { favorites: 1 },
      { views30d: 3 },
      { multiChain: true },
      { fresh: true },
      { categoryPriority: 4 },
    ]
    for (const add of additions) {
      expect(computeRelevance({ ...base, ...add })).toBeGreaterThanOrEqual(baseScore)
    }
  })

  it("treats a manual priority of 0 as a veto", () => {
    expect(computeRelevance({ ...everything, manualPriority: 0 })).toBe(0)
  })

  it("treats a manual priority of 1–5 as a floor, not a ceiling", () => {
    expect(computeRelevance({ ...none, manualPriority: 5 })).toBe(90)
    expect(computeRelevance({ ...none, manualPriority: 1 })).toBe(10)
    expect(computeRelevance({ ...everything, manualPriority: 1 })).toBe(100)
  })

  it("accepts custom weights", () => {
    const weights = { ...RELEVANCE_WEIGHTS, category: 0, fresh: 50 }
    expect(computeRelevance({ ...none, categoryPriority: 5, fresh: true }, weights)).toBe(50)
  })
})

describe("relevancePinFloor", () => {
  it("maps manual priority 1–5 to 10, 30, 50, 70, 90", () => {
    expect([1, 2, 3, 4, 5].map(relevancePinFloor)).toEqual([10, 30, 50, 70, 90])
  })
})

describe("relevanceBand", () => {
  it("puts 100 in the top band", () => {
    expect(relevanceBand(0)).toBe(0)
    expect(relevanceBand(9)).toBe(0)
    expect(relevanceBand(70)).toBe(7)
    expect(relevanceBand(100)).toBe(9)
    expect(relevanceBandLabel(9)).toBe("90–100")
    expect(relevanceBandLabel(3)).toBe("30–39")
  })
})
