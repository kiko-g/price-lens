import { beforeEach, expect, it, vi } from "vitest"
import { getProductDetail } from "../product-detail"

const { lookup, publicClient, resolveUser, favorite, cache } = vi.hoisted(() => ({
  lookup: vi.fn(),
  publicClient: {},
  resolveUser: vi.fn(),
  favorite: vi.fn(),
  cache: new Map<string, unknown>(),
}))

vi.mock("server-only", () => ({}))
vi.mock("next/cache", () => ({
  unstable_cache: (read: () => Promise<unknown>, keys: string[]) => async () => {
    const key = JSON.stringify(keys)
    if (!cache.has(key)) cache.set(key, await read())
    return cache.get(key)
  },
}))
vi.mock("../products", () => ({ storeProductQueries: { getById: lookup } }))
vi.mock("@/lib/supabase/public", () => ({ createPublicClient: () => publicClient }))
vi.mock("@/lib/supabase/tools", () => ({ resolveUser }))
vi.mock("@/lib/supabase/server", () => ({
  createClient: () => {
    const query = { select: () => query, eq: () => query, maybeSingle: favorite }
    return { from: () => query }
  },
}))

beforeEach(() => {
  vi.resetAllMocks()
  cache.clear()
})

it("reuses the product row across shoppers while reading each signed-in shopper's favorite separately", async () => {
  lookup.mockResolvedValue({ data: { id: 7, price: 1.49 } })
  resolveUser.mockResolvedValueOnce({ id: "a" }).mockResolvedValueOnce(null).mockResolvedValueOnce({ id: "b" })
  favorite.mockResolvedValueOnce({ data: { id: 42 } }).mockResolvedValueOnce({ data: null })
  expect(await getProductDetail("7")).toMatchObject({ is_favorited: true })
  expect(await getProductDetail("7")).not.toHaveProperty("is_favorited")
  expect(await getProductDetail("7")).toMatchObject({ is_favorited: false })
  expect(lookup).toHaveBeenCalledTimes(1)
  expect(lookup).toHaveBeenCalledWith("7", null, publicClient)
  expect(favorite).toHaveBeenCalledTimes(2)
})

it("retries the public read after a transient database error", async () => {
  resolveUser.mockResolvedValue(null)
  lookup.mockResolvedValueOnce({ error: { message: "timeout" } }).mockResolvedValueOnce({ data: { id: 7 } })
  await expect(getProductDetail("7")).rejects.toThrow("timeout")
  await expect(getProductDetail("7")).resolves.toEqual({ id: 7 })
})
