import type { SupabaseClient } from "@supabase/supabase-js"
import { describe, expect, it, vi } from "vitest"
import { ACTIVE_PRIORITIES } from "@/lib/business/priority"
import { fetchBlockedLimitedOrigins, fetchTrackedCountsByPriority } from "@/lib/business/scrape-coverage"
import { SCRAPING_ORIGINS } from "@/lib/business/scrape-policy"
import { StoreOrigin } from "@/lib/scrapers/types"
import type { Database } from "@/types/supabase"

vi.mock("@/lib/queries/homepage-drops", () => ({ getHomepageDrops: vi.fn() }))
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: vi.fn() }))
vi.mock("next/cache", () => ({ unstable_cache: (read: () => Promise<unknown>) => read }))

function rpcReturning(result: {
  data: { priority: number; total: number }[] | null
  error: { code?: string; message?: string; details?: string; hint?: string } | null
}) {
  const rpc = vi.fn().mockResolvedValue(result)
  return { client: { rpc } as unknown as SupabaseClient<Database>, rpc }
}

describe("fetchTrackedCountsByPriority", () => {
  it("counts every active priority across the scraped stores in one call", async () => {
    const { client, rpc } = rpcReturning({
      data: [
        { priority: 5, total: 1200 },
        { priority: 3, total: 9000 },
      ],
      error: null,
    })

    const counts = await fetchTrackedCountsByPriority(client)

    expect(rpc).toHaveBeenCalledTimes(1)
    expect(rpc).toHaveBeenCalledWith("count_tracked_products_by_priority", {
      p_origin_ids: [...SCRAPING_ORIGINS],
      p_priorities: [...ACTIVE_PRIORITIES],
    })
    expect(counts).toEqual(
      Object.fromEntries(ACTIVE_PRIORITIES.map((p) => [p, p === 5 ? 1200 : p === 3 ? 9000 : 0])),
    )
  })

  it("reports the Postgres error code when the message is empty", async () => {
    const { client } = rpcReturning({ data: null, error: { code: "57014", message: "" } })
    await expect(fetchTrackedCountsByPriority(client)).rejects.toThrow("57014")
  })
})

function clientReturning(result: { count: number | null; error: { message: string } | null }) {
  const query = {
    select: () => query,
    eq: () => query,
    gte: () => Promise.resolve(result),
  }
  return { from: () => query } as unknown as SupabaseClient<Database>
}

const NOW = new Date("2026-12-08T08:00:00Z")

describe("fetchBlockedLimitedOrigins", () => {
  it("leaves Continente unblocked without recent 403s", async () => {
    expect(await fetchBlockedLimitedOrigins(clientReturning({ count: 0, error: null }), NOW)).toEqual([])
  })

  it("blocks Continente after a recent 403", async () => {
    const blocked = await fetchBlockedLimitedOrigins(clientReturning({ count: 1, error: null }), NOW)
    expect(blocked).toEqual([StoreOrigin.Continente])
  })

  it("treats a failed lookup as blocked", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {})
    const blocked = await fetchBlockedLimitedOrigins(
      clientReturning({ count: null, error: { message: "timeout" } }),
      NOW,
    )
    expect(blocked).toEqual([StoreOrigin.Continente])
  })
})
