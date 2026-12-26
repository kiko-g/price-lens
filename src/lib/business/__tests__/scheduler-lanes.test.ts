import type { SupabaseClient } from "@supabase/supabase-js"
import { describe, expect, it, vi } from "vitest"
import { REFRESH_SCHEDULE_POLICY } from "@/lib/business/refresh-schedule"
import { fetchSlaLaneProducts, type MaintenancePlan } from "@/lib/business/scheduler-lanes"
import { SCRAPING_ORIGINS } from "@/lib/business/scrape-policy"
import type { Database } from "@/types/supabase"

vi.mock("@/lib/queries/deals-feed", () => ({ getHomepageDrops: vi.fn() }))
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: vi.fn() }))
vi.mock("next/cache", () => ({ unstable_cache: (read: () => Promise<unknown>) => read }))

const NOW = new Date("2026-12-26T12:00:00Z")

const row = (id: number, priority: number | null = null) => ({
  id,
  url: `https://www.auchan.pt/pt/p/${id}.html`,
  name: `Product ${id}`,
  origin_id: 2,
  priority,
  updated_at: "2026-12-01T00:00:00Z",
})

type QueryResult = { data: unknown; error: unknown; count?: number | null }

/** Chainable store_products query; resolves by whether the priority filters were used. */
function fakeClient(options: { rpc: QueryResult; byIds: QueryResult; byPriority: QueryResult }) {
  const rpc = vi.fn().mockResolvedValue(options.rpc)
  const from = vi.fn(() => {
    const calls: string[] = []
    const builder: Record<string, unknown> = {}
    for (const method of ["select", "in", "or", "not", "eq", "order", "limit"]) {
      builder[method] = (...args: unknown[]) => {
        calls.push(`${method}:${JSON.stringify(args[0])}`)
        return builder
      }
    }
    builder.then = (resolve: (value: QueryResult) => unknown) =>
      resolve(calls.some((c) => c.startsWith('in:"priority"')) ? options.byPriority : options.byIds)
    return builder
  })
  return { client: { rpc, from } as unknown as SupabaseClient<Database>, rpc, from }
}

const relevancePlan: MaintenancePlan = { source: "relevance", dailyCapacity: 1400, fallbackRefreshHours: { 5: 240 } }

describe("fetchSlaLaneProducts maintenance", () => {
  it("queues the relevance schedule in its order with each product's interval", async () => {
    const { client, rpc } = fakeClient({
      rpc: {
        data: {
          stretch: 11.7,
          required_daily: 16333,
          tracked: 33829,
          backlog: 8057,
          products: [
            { id: 2, relevance: 55, interval_hours: 561.6, due_ratio: 3.2 },
            { id: 1, relevance: 80, interval_hours: 280.8, due_ratio: 1.4 },
          ],
        },
        error: null,
      },
      byIds: { data: [row(1), row(2)], error: null },
      byPriority: { data: [], error: null },
    })

    const result = await fetchSlaLaneProducts(client, NOW, 36, relevancePlan, [], [])

    expect(rpc).toHaveBeenCalledWith("get_relevance_refresh_queue", {
      p_policy: REFRESH_SCHEDULE_POLICY,
      p_origin_ids: [...SCRAPING_ORIGINS],
      p_daily_capacity: 1400,
      p_limit: 36,
    })
    expect(result.products.map((p) => [p.id, p.refreshHours, p.lane])).toEqual([
      [2, 561.6, "sla"],
      [1, 280.8, "sla"],
    ])
    expect(result.maintenanceSource).toBe("relevance")
    expect(result.relevanceSchedule).toEqual({ stretch: 11.7, requiredDaily: 16333, tracked: 33829 })
    expect(result.backlogSize).toBe(8057)
  })

  it("falls back to priority intervals when the relevance query fails", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {})
    const { client } = fakeClient({
      rpc: { data: null, error: { message: "function does not exist" } },
      byIds: { data: [], error: null },
      byPriority: { data: [row(9, 5)], error: null, count: 1 },
    })

    const result = await fetchSlaLaneProducts(client, NOW, 36, relevancePlan, [], [])

    expect(result.maintenanceSource).toBe("priority")
    expect(result.relevanceSchedule).toBeNull()
    expect(result.products.map((p) => [p.id, p.refreshHours])).toEqual([[9, undefined]])
    expect(error).toHaveBeenCalledWith(
      "[Scheduler] Relevance maintenance failed, using priority intervals:",
      expect.any(Error),
    )
    error.mockRestore()
  })

  it("uses priority intervals without calling the relevance query on a priority plan", async () => {
    const { client, rpc } = fakeClient({
      rpc: { data: null, error: null },
      byIds: { data: [], error: null },
      byPriority: { data: [row(3, 4)], error: null, count: 1 },
    })

    const result = await fetchSlaLaneProducts(client, NOW, 36, { source: "priority", refreshHours: { 4: 480 } }, [], [])

    expect(rpc).not.toHaveBeenCalled()
    expect(result.maintenanceSource).toBe("priority")
    expect(result.products.map((p) => p.id)).toEqual([3])
  })
})
