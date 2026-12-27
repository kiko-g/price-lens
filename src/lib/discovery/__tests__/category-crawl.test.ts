import { afterEach, describe, expect, it, vi } from "vitest"
import { runCategoryCrawlDiscovery } from "../category-crawl"

vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => ({}) }))
vi.mock("@/lib/supabase/fetch-all", () => ({
  fetchAll: async () => ({ data: [{ url: "https://www.pingodoce.pt/home/produtos/leite-123.html" }], error: null }),
}))
vi.mock("../stores", async () => {
  const { pingoDoceConfig } = await import("../stores/pingo-doce")
  return { getCategoryCrawlConfig: () => ({ ...pingoDoceConfig, delayMs: 0 }) }
})

const catalog = "Search-Show?cgid=ec_food_milk"
const product = '<a href="/home/produtos/leite-123.html">Leite</a>'

async function crawl(...pages: (string | number)[]) {
  vi.stubGlobal("fetch", async () => {
    const page = pages.shift()
    if (page === undefined) throw new Error("Unexpected request")
    return typeof page === "number" ? new Response(null, { status: page }) : new Response(page)
  })
  return runCategoryCrawlDiscovery(3, { dryRun: true })
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe("Pingo Doce category discovery", () => {
  it("reports a landing page without categories", async () => {
    expect((await crawl("<html>Freshpage</html>")).errors[0]).toContain("No top-level categories")
  })

  it("reports an empty grid and invalid product links", async () => {
    expect((await crawl(catalog, "")).errors[0]).toContain("No valid product URLs")
    expect((await crawl(catalog, product.replace("-123", ""), "")).errors[0]).toContain("No valid product URLs")
  })

  it("reports an HTTP failure instead of accepting a partial crawl", async () => {
    expect((await crawl(catalog, product, 403)).errors[0]).toContain("offset 200 returned HTTP 403")
  })

  it("stops if pagination repeats a page", async () => {
    expect((await crawl(catalog, product, product)).errors[0]).toContain("repeated product URLs")
  })

  it("accepts a valid catalog with no new products", async () => {
    const result = await crawl(catalog, product, "")
    expect(result.errors).toEqual([])
    expect(result.urlsExisting).toBe(1)
    expect(result.urlsNew).toBe(0)
  })
})
