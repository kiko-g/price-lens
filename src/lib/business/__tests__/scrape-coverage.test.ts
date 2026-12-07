import type { SupabaseClient } from "@supabase/supabase-js"
import { describe, expect, it, vi } from "vitest"
import { fetchBlockedLimitedOrigins } from "@/lib/business/scrape-coverage"
import { StoreOrigin } from "@/lib/scrapers/types"
import type { Database } from "@/types/supabase"

vi.mock("@/lib/queries/homepage-drops", () => ({ getHomepageDrops: vi.fn() }))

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
