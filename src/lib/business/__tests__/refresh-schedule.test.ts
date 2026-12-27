import { describe, expect, it } from "vitest"
import type { RelevanceRun } from "@/lib/business/relevance"
import {
  REFRESH_SCHEDULE_POLICY,
  relevanceBaseHours,
  relevanceFallbackReason,
  relevanceRefreshHours,
  schedulingRelevance,
  volatilityFactor,
} from "@/lib/business/refresh-schedule"

const NOW = new Date("2026-12-26T12:00:00Z")

function run(overrides: Partial<RelevanceRun> = {}): RelevanceRun {
  return {
    computed_at: "2026-12-26T04:00:00Z",
    scored: 56000,
    changed: 100,
    removed: 0,
    duration_ms: 900,
    weights: {} as RelevanceRun["weights"],
    ...overrides,
  }
}

describe("relevanceBaseHours", () => {
  it("picks the highest tier the score reaches", () => {
    expect(relevanceBaseHours(100)).toBe(24)
    expect(relevanceBaseHours(70)).toBe(24)
    expect(relevanceBaseHours(69)).toBe(48)
    expect(relevanceBaseHours(50)).toBe(48)
    expect(relevanceBaseHours(30)).toBe(96)
  })

  it("leaves products below the last tier unscheduled", () => {
    expect(relevanceBaseHours(29)).toBeNull()
    expect(relevanceBaseHours(0)).toBeNull()
  })
})

describe("volatilityFactor", () => {
  it("is neutral when volatility is unknown", () => {
    expect(volatilityFactor(null)).toBe(1)
    expect(volatilityFactor(undefined)).toBe(1)
    expect(volatilityFactor(Number.NaN)).toBe(1)
  })

  it("lengthens stable prices and shortens volatile ones, saturating", () => {
    expect(volatilityFactor(0)).toBe(REFRESH_SCHEDULE_POLICY.stableFactor)
    expect(volatilityFactor(0.12)).toBeCloseTo(REFRESH_SCHEDULE_POLICY.volatileFactor)
    expect(volatilityFactor(0.5)).toBeCloseTo(REFRESH_SCHEDULE_POLICY.volatileFactor)
    expect(volatilityFactor(0.06)).toBeCloseTo(1.0833, 3)
  })
})

describe("relevanceRefreshHours", () => {
  // Same cases as the rolled-back SQL check of the migration.
  it.each([
    [75, null, 24],
    [75, 0, 36],
    [75, 0.12, 16],
    [55, 0.06, 52],
    [70, 0.5, 16],
    [49, 0.03, 124],
  ])("relevance %d with cv %s refreshes every %d hours", (relevance, cv, hours) => {
    expect(relevanceRefreshHours(relevance, cv)).toBeCloseTo(hours)
  })

  it("is null below the last tier", () => {
    expect(relevanceRefreshHours(10, 0.2)).toBeNull()
  })
})

describe("schedulingRelevance", () => {
  it("adds the freshness bonus back to stale products so they keep their tier", () => {
    expect(schedulingRelevance(40, true)).toBe(40)
    expect(schedulingRelevance(25, false)).toBe(25 + REFRESH_SCHEDULE_POLICY.freshBonus)
    expect(relevanceBaseHours(schedulingRelevance(25, false))).toBe(relevanceBaseHours(40))
  })

  it("caps at 100", () => {
    expect(schedulingRelevance(95, false)).toBe(100)
  })
})

describe("relevanceFallbackReason", () => {
  it("allows a run from last night", () => {
    expect(relevanceFallbackReason(run(), NOW)).toBeNull()
  })

  it("falls back when relevance is missing, stale, empty or malformed", () => {
    expect(relevanceFallbackReason(null, NOW)).toMatch(/never/)
    expect(relevanceFallbackReason(run({ computed_at: "2026-12-24T12:00:00Z" }), NOW)).toMatch(/48h old/)
    expect(relevanceFallbackReason(run({ scored: 0 }), NOW)).toMatch(/no products/)
    expect(relevanceFallbackReason(run({ computed_at: "not a date" }), NOW)).toMatch(/timestamp/)
  })
})
