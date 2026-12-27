import { describe, expect, it } from "vitest"
import { getLaneQuotasPerRun, LANE_SHARES } from "@/lib/business/scrape-budget"

describe("getLaneQuotasPerRun", () => {
  it("reserves about a tenth of every run for the healing lane", () => {
    expect(getLaneQuotasPerRun(30)).toEqual({ runsPerDay: 48, perRunBudget: 40, sla: 36, healing: 4, longTail: 0 })
  })

  it("never hands out more than the run budget", () => {
    expect(LANE_SHARES.sla + LANE_SHARES.healing + LANE_SHARES.longTail).toBeLessThanOrEqual(1)
    for (const minutes of [15, 30, 60]) {
      const quotas = getLaneQuotasPerRun(minutes)
      expect(quotas.sla + quotas.healing + quotas.longTail).toBeLessThanOrEqual(quotas.perRunBudget)
    }
  })
})
