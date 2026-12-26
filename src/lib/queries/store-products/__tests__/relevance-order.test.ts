import { describe, expect, it, vi } from "vitest"
import { queryStoreProducts } from "@/lib/queries/store-products/query"
import type { StoreProductsQueryParams, SupabaseClient } from "@/lib/queries/store-products/types"
import { buildPageTitle } from "@/lib/business/page-title"

vi.mock("@/lib/supabase/server", () => ({ createClient: () => ({}) }))

type Call = [method: string, ...args: unknown[]]

function recordingClient() {
  const calls: Call[] = []
  const builder: object = new Proxy(
    {},
    {
      get(_, method: string) {
        if (method === "then") {
          const source = calls.findLast(([m]) => m === "rpc" || m === "from")
          const data = source?.[1] === "canonical_categories" ? [] : [{ id: 1 }]
          return (resolve: (value: unknown) => void) => resolve({ data, error: null })
        }
        return (...args: unknown[]) => {
          calls.push([method, ...args])
          return builder
        }
      },
    },
  )
  return { client: builder as SupabaseClient, calls }
}

async function sourceAndOrder(params: StoreProductsQueryParams) {
  const { client, calls } = recordingClient()
  await queryStoreProducts(params, client)
  const source = calls.find(
    ([method, name]) => (method === "rpc" || method === "from") && name !== "canonical_categories",
  )
  return {
    source: source?.slice(0, 2),
    orders: calls.filter(([method]) => method === "order").map(([, column]) => column),
  }
}

describe("product listing order", () => {
  it("browses by relevance by default without a client-side sort", async () => {
    expect(await sourceAndOrder({})).toEqual({ source: ["rpc", "store_products_by_relevance"], orders: [] })
  })

  it("keeps relevance order inside a canonical category", async () => {
    const { source, orders } = await sourceAndOrder({ canonicalCategory: { categoryId: 2 } })
    expect(source).toEqual(["rpc", "store_products_with_canonical_by_relevance"])
    expect(orders).toEqual([])
  })

  it("ranks searches by text match, leaving relevance as the tie-breaker inside the RPC", async () => {
    const { source, orders } = await sourceAndOrder({ search: { query: "leite", searchIn: "any" } })
    expect(source).toEqual(["rpc", "search_products_ranked"])
    expect(orders).toEqual([])
  })

  it("falls back to table order when unavailable products are included", async () => {
    const { source, orders } = await sourceAndOrder({ flags: { onlyAvailable: false } })
    expect(source).toEqual(["from", "store_products"])
    expect(orders).toEqual(["updated_at", "id"])
  })

  it("uses the table for explicit sorts", async () => {
    const { source, orders } = await sourceAndOrder({ sort: { sortBy: "price-low-high" } })
    expect(source).toEqual(["from", "store_products"])
    expect(orders).toEqual(["price"])
  })
})

describe("buildPageTitle", () => {
  it("omits the default relevance sort and names explicit ones", () => {
    expect(buildPageTitle({ sortBy: "relevance" })).toBe("Products")
    expect(buildPageTitle({ sortBy: "a-z" })).toBe("A to Z Products")
  })
})
