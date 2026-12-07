import { describe, expect, it } from "vitest"
import { PRIORITY_REFRESH_HOURS } from "@/lib/business/priority"
import { computeRefreshPolicy, DEMAND_REFRESH_HOURS } from "@/lib/business/scrape-policy"

function dailyScrapes(counts: Record<number, number>, refreshHours: Record<number, number>) {
  return Object.entries(counts).reduce((sum, [priority, count]) => sum + (count * 24) / refreshHours[Number(priority)]!, 0)
}

describe("computeRefreshPolicy", () => {
  it("keeps the base intervals when the budget already covers them", () => {
    const policy = computeRefreshPolicy({ 5: 100, 4: 100, 3: 100, 2: 100 }, 10, 1_920)

    expect(policy.stretchFactor).toBe(1)
    expect(policy.refreshHours[5]).toBe(PRIORITY_REFRESH_HOURS[5])
    expect(policy.refreshHours[2]).toBe(PRIORITY_REFRESH_HOURS[2])
  })

  it("stretches every priority by the same factor to fit the budget", () => {
    const counts = { 5: 11_639, 4: 6_903, 3: 1_465, 2: 8_580 }
    const demand = 200
    const capacity = 1_920
    const policy = computeRefreshPolicy(counts, demand, capacity)

    expect(policy.stretchFactor).toBeGreaterThan(5)
    expect(policy.refreshHours[4]! / policy.refreshHours[5]!).toBeCloseTo(2, 1)

    const demandScrapes = (demand * 24) / DEMAND_REFRESH_HOURS
    expect(dailyScrapes(counts, policy.refreshHours) + demandScrapes).toBeLessThanOrEqual(capacity)
  })

  it("never divides by zero when demand alone exceeds the budget", () => {
    const policy = computeRefreshPolicy({ 5: 1_000 }, 5_000, 1_920)

    expect(Number.isFinite(policy.stretchFactor)).toBe(true)
    expect(policy.maintenanceCapacity).toBe(1)
  })
})
