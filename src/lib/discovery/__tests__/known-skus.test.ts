import { describe, expect, it, vi } from "vitest"

vi.mock("@/lib/supabase/server", () => ({ createAdminClient: vi.fn() }))

import { applyUrlMoves, MAX_URL_MOVES_PER_RUN, planUrlMoves, type KnownSkus, type UrlMove } from "../known-skus"

const listing = (id: number, url: string) => ({ id, url, normalizedUrl: url })

function knownSkus(entries: [string, ReturnType<typeof listing> | null][]): KnownSkus {
  return new Map(entries)
}

describe("planUrlMoves", () => {
  it("moves a known SKU found at a new URL", () => {
    const known = knownSkus([["123", listing(1, "https://store.pt/old-123.html")]])
    expect(planUrlMoves([{ url: "https://store.pt/new-123.html", sku: "123" }], known)).toEqual([
      { id: 1, sku: "123", from: "https://store.pt/old-123.html", to: "https://store.pt/new-123.html" },
    ])
  })

  it("ignores unchanged URLs, including ones stored un-normalized", () => {
    const known = knownSkus([
      ["1", listing(1, "https://store.pt/a-1.html")],
      ["2", { id: 2, url: "https://store.pt/b-2.html?x=1", normalizedUrl: "https://store.pt/b-2.html" }],
    ])
    const found = [
      { url: "https://store.pt/a-1.html", sku: "1" },
      { url: "https://store.pt/b-2.html", sku: "2" },
    ]
    expect(planUrlMoves(found, known)).toEqual([])
  })

  it("skips SKUs shared by several listings", () => {
    const known = knownSkus([["123", null]])
    expect(planUrlMoves([{ url: "https://store.pt/new-123.html", sku: "123" }], known)).toEqual([])
  })

  it("skips unknown SKUs", () => {
    expect(planUrlMoves([{ url: "https://store.pt/x-9.html", sku: "9" }], knownSkus([]))).toEqual([])
  })

  it("never moves onto a URL another listing already holds", () => {
    const known = knownSkus([
      ["1", listing(1, "https://store.pt/old-1.html")],
      ["2", listing(2, "https://store.pt/shared.html")],
    ])
    expect(planUrlMoves([{ url: "https://store.pt/shared.html", sku: "1" }], known)).toEqual([])
  })

  it("skips a SKU seen at two different new URLs and dedupes repeats of the same one", () => {
    const known = knownSkus([
      ["1", listing(1, "https://store.pt/old-1.html")],
      ["2", listing(2, "https://store.pt/old-2.html")],
    ])
    const found = [
      { url: "https://store.pt/a-1.html", sku: "1" },
      { url: "https://store.pt/b-1.html", sku: "1" },
      { url: "https://store.pt/new-2.html", sku: "2" },
      { url: "https://store.pt/new-2.html", sku: "2" },
    ]
    expect(planUrlMoves(found, known).map((move) => move.id)).toEqual([2])
  })
})

describe("applyUrlMoves", () => {
  function recordingClient() {
    const updates: { values: Record<string, unknown>; filters: [string, unknown][] }[] = []
    const client = {
      from: () => ({
        update: (values: Record<string, unknown>) => {
          const entry = { values, filters: [] as [string, unknown][] }
          updates.push(entry)
          const builder = {
            eq: (column: string, value: unknown) => {
              entry.filters.push([column, value])
              return entry.filters.length === 2 ? Promise.resolve({ error: null }) : builder
            },
          }
          return builder
        },
      }),
    }
    return { client: client as never, updates }
  }

  const move = (id: number): UrlMove => ({ id, sku: String(id), from: `old-${id}`, to: `new-${id}` })

  it("updates the URL guarded by the old one and clears scrape state", async () => {
    const { client, updates } = recordingClient()
    const result = await applyUrlMoves(client, [move(7)], { logPrefix: "[test]" })
    expect(result).toEqual({ moved: [move(7)], errors: [] })
    expect(updates).toEqual([
      {
        values: { url: "new-7", scraped_at: null, last_http_status: null },
        filters: [
          ["id", 7],
          ["url", "old-7"],
        ],
      },
    ])
  })

  it("caps moves per run and writes nothing on dry runs", async () => {
    const { client, updates } = recordingClient()
    const moves = Array.from({ length: MAX_URL_MOVES_PER_RUN + 5 }, (_, i) => move(i))
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {})
    const result = await applyUrlMoves(client, moves, { dryRun: true, logPrefix: "[test]" })
    expect(result.moved).toHaveLength(MAX_URL_MOVES_PER_RUN)
    expect(updates).toHaveLength(0)
    warn.mockRestore()
  })
})
