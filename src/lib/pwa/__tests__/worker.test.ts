import { readFileSync } from "node:fs"
import { runInNewContext } from "node:vm"
import { describe, expect, it, vi } from "vitest"

const worker = readFileSync("public/sw.js", "utf8")
const origin = "https://lince.example"

function startWorker(fetch: typeof globalThis.fetch) {
  const listeners = new Map()
  const reader = new Response("<h1>Saved prices</h1>")
  const cache = { match: vi.fn(async () => reader) }
  const caches = {
    keys: async () => ["static-v1", "runtime-v1", "images-v1", "other-app"],
    delete: vi.fn(),
    open: async () => cache,
  }
  runInNewContext(worker, {
    self: { location: { origin }, addEventListener: listeners.set.bind(listeners), clients: { claim: vi.fn() } },
    fetch,
    caches,
    URL,
    AbortController,
    setTimeout,
    clearTimeout,
  })

  function request(path: string, mode = "navigate", method = "GET") {
    const respondWith = vi.fn()
    listeners.get("fetch")({ request: { url: new URL(path, origin).href, mode, method }, respondWith })
    return respondWith.mock.calls[0]?.[0] as Promise<Response> | undefined
  }
  return { request, cache, caches, listeners, reader }
}

describe("Lince offline reader", () => {
  it("removes the three old runtime caches while preserving other apps' caches", async () => {
    const { listeners, caches } = startWorker(vi.fn())
    const waitUntil = vi.fn()
    listeners.get("activate")({ waitUntil })
    await waitUntil.mock.calls[0][0]
    expect(caches.delete.mock.calls.flat()).toEqual(["static-v1", "runtime-v1", "images-v1"])
  })

  it("leaves APIs, auth callbacks, framework data, and mutations to the network", () => {
    const { request, cache } = startWorker(vi.fn())
    expect(request("/api/favorites")).toBeUndefined()
    expect(request("/api/store_products/quick?q=leite", "cors")).toBeUndefined()
    expect(request("/auth/callback")).toBeUndefined()
    expect(request("/products/1?_rsc=a", "cors")).toBeUndefined()
    expect(request("/profile", "navigate", "POST")).toBeUndefined()
    expect(request("https://other.example/image.png")).toBeUndefined()
    expect(cache.match).not.toHaveBeenCalled()
  })

  it("serves the reader on connection failure and upstream 5xx, but preserves 404s", async () => {
    const missing = new Response(null, { status: 404 })
    const fetch = vi
      .fn()
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValueOnce(new Response(null, { status: 503 }))
      .mockResolvedValueOnce(missing)
    const { request, reader } = startWorker(fetch)
    expect(await request("/products/1")).toBe(reader)
    expect(await request("/deals")).toBe(reader)
    expect(await request("/products/missing")).toBe(missing)
  })
})
