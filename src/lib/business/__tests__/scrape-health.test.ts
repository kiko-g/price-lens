import { describe, expect, it, vi } from "vitest"
import {
  alertSignature,
  decideNotification,
  overallSeverity,
  type HealthAlert,
  type HealthNotificationState,
} from "@/lib/business/scrape-health"

vi.mock("@/lib/business/scrape-coverage", () => ({ resolveScrapeCoverage: vi.fn() }))

const NOW = new Date("2026-12-08T08:00:00Z")
const HOUR = 60 * 60 * 1000

const overdue: HealthAlert = { severity: "critical", signal: "overdue_2", message: "Auchan: 60.1% overdue" }
const blocked: HealthAlert = { severity: "critical", signal: "http_403_2", message: "Auchan: 40 products 403" }

function state(severity: HealthNotificationState["severity"], alerts: HealthAlert[], hoursAgo: number) {
  return {
    severity,
    signature: alertSignature(alerts),
    notifiedAt: new Date(NOW.getTime() - hoursAgo * HOUR).toISOString(),
  }
}

describe("alertSignature", () => {
  it("ignores message wording and order so drifting percentages do not re-alert", () => {
    const drifted = { ...overdue, message: "Auchan: 61.4% overdue" }
    expect(alertSignature([overdue, blocked])).toBe(alertSignature([blocked, drifted]))
  })
})

describe("decideNotification", () => {
  it("stays quiet while healthy", () => {
    expect(decideNotification(null, "ok", "", NOW)).toBeNull()
    expect(decideNotification(state("ok", [], 1), "ok", "", NOW)).toBeNull()
  })

  it("alerts on the first problem", () => {
    expect(decideNotification(null, "critical", alertSignature([overdue]), NOW)).toBe("alert")
  })

  it("does not repeat an unchanged problem within a day", () => {
    const previous = state("critical", [overdue], 8)
    expect(decideNotification(previous, "critical", alertSignature([overdue]), NOW)).toBeNull()
  })

  it("sends a daily reminder while a problem persists", () => {
    const previous = state("critical", [overdue], 24)
    expect(decideNotification(previous, "critical", alertSignature([overdue]), NOW)).toBe("alert")
  })

  it("alerts immediately when a new problem appears", () => {
    const previous = state("critical", [overdue], 1)
    expect(decideNotification(previous, "critical", alertSignature([overdue, blocked]), NOW)).toBe("alert")
  })

  it("announces recovery once", () => {
    expect(decideNotification(state("critical", [overdue], 1), "ok", "", NOW)).toBe("resolved")
  })
})

describe("overallSeverity", () => {
  it("takes the worst alert", () => {
    expect(overallSeverity([])).toBe("ok")
    expect(overallSeverity([{ ...overdue, severity: "warn" }])).toBe("warn")
    expect(overallSeverity([{ ...overdue, severity: "warn" }, blocked])).toBe("critical")
  })
})
