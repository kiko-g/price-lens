// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest"
import type { User } from "@supabase/supabase-js"

const mockGet = vi.hoisted(() => vi.fn())
const mockPost = vi.hoisted(() => vi.fn())
vi.mock("axios", () => ({ default: { get: mockGet, post: mockPost } }))

import {
  consumePendingMerge,
  markPendingMerge,
  readFavoritesMirror,
  readMirrorSyncedAt,
  writeFavoritesMirror,
} from "@/lib/favorites/local-mirror"
import { syncDeviceFavorites } from "@/lib/favorites/sync-device-favorites"

const NOW = 1_700_000_000_000
const user = (id: string, isAnonymous: boolean) => ({ id, is_anonymous: isAnonymous }) as User

describe("syncDeviceFavorites", () => {
  beforeEach(() => {
    localStorage.clear()
    vi.clearAllMocks()
  })

  it("restores the device copy into a replacement anonymous account", async () => {
    writeFavoritesMirror({ ownerId: "anon-old", ids: [1, 2, 3] })
    mockGet.mockResolvedValue({ data: { ids: [2] } })
    mockPost.mockResolvedValue({ data: { added: 2 } })

    await expect(syncDeviceFavorites(user("anon-new", true), NOW)).resolves.toBe(2)

    expect(mockPost).toHaveBeenCalledWith("/api/favorites/bulk", { store_product_ids: [1, 3] })
    expect(readFavoritesMirror()).toEqual({ ownerId: "anon-new", ids: [2, 1, 3] })
    expect(readMirrorSyncedAt()).toBe(NOW)
  })

  it("uploads in chunks the bulk route accepts", async () => {
    const ids = Array.from({ length: 1200 }, (_, i) => i + 1)
    writeFavoritesMirror({ ownerId: "anon-old", ids })
    mockGet.mockResolvedValue({ data: { ids: [] } })
    mockPost.mockResolvedValue({ data: { added: 1 } })

    await syncDeviceFavorites(user("anon-new", true), NOW)

    expect(mockPost.mock.calls.map(([, body]) => body.store_product_ids.length)).toEqual([500, 500, 200])
  })

  it("keeps the device copy and the pending merge when the upload fails", async () => {
    writeFavoritesMirror({ ownerId: "anon-1", ids: [7] })
    markPendingMerge()
    mockGet.mockResolvedValue({ data: { ids: [] } })
    mockPost.mockRejectedValue(new Error("network"))

    await expect(syncDeviceFavorites(user("google-1", false), NOW)).rejects.toThrow("network")

    expect(readFavoritesMirror()).toEqual({ ownerId: "anon-1", ids: [7] })
    expect(consumePendingMerge()).toBe(true)
  })

  it("skips the network when this account was synced recently", async () => {
    writeFavoritesMirror({ ownerId: "anon-1", ids: [7] })
    localStorage.setItem("lince:favorites:synced-at:v1", String(NOW - 1000))

    await expect(syncDeviceFavorites(user("anon-1", true), NOW)).resolves.toBe(0)
    expect(mockGet).not.toHaveBeenCalled()
  })
})
