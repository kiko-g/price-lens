// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest"

import {
  MIRROR_REFRESH_MS,
  addToFavoritesMirror,
  clearFavoritesMirror,
  consumePendingMerge,
  favoritesToUpload,
  markPendingMerge,
  needsServerSync,
  readFavoritesMirror,
  readMirrorSyncedAt,
  removeFromFavoritesMirror,
  writeMirrorSyncedAt,
} from "@/lib/favorites/local-mirror"

describe("favourites device copy", () => {
  beforeEach(() => localStorage.clear())

  it("adds and removes IDs under the current owner without duplicates", () => {
    addToFavoritesMirror("anon-1", 10)
    addToFavoritesMirror("anon-1", 10)
    addToFavoritesMirror("anon-1", 20)
    expect(readFavoritesMirror()).toEqual({ ownerId: "anon-1", ids: [10, 20] })

    removeFromFavoritesMirror("anon-1", 10)
    expect(readFavoritesMirror()).toEqual({ ownerId: "anon-1", ids: [20] })
  })

  it("discards corrupt or malformed storage", () => {
    localStorage.setItem("lince:favorites:v1", "{not json")
    expect(readFavoritesMirror()).toEqual({ ownerId: null, ids: [] })

    localStorage.setItem("lince:favorites:v1", JSON.stringify({ ownerId: 5, ids: [1, "2", -3, 1.5, 4] }))
    expect(readFavoritesMirror()).toEqual({ ownerId: null, ids: [1, 4] })
  })

  it("consumes the pending merge flag once", () => {
    markPendingMerge()
    expect(consumePendingMerge()).toBe(true)
    expect(consumePendingMerge()).toBe(false)
  })

  it("clears everything on explicit sign-out", () => {
    addToFavoritesMirror("user-1", 1)
    markPendingMerge()
    writeMirrorSyncedAt(123)
    clearFavoritesMirror()
    expect(readFavoritesMirror().ids).toEqual([])
    expect(consumePendingMerge()).toBe(false)
    expect(readMirrorSyncedAt()).toBe(0)
  })
})

describe("favoritesToUpload", () => {
  const mirror = { ownerId: "anon-old", ids: [1, 2, 3] }

  it("restores into a new anonymous account after the session was lost", () => {
    expect(
      favoritesToUpload({ mirror, server: [2], userId: "anon-new", isAnonymous: true, pendingMerge: false }),
    ).toEqual([1, 3])
  })

  it("merges into a Google account only when a merge is pending", () => {
    const base = { mirror, server: [3], userId: "google-1", isAnonymous: false }
    expect(favoritesToUpload({ ...base, pendingMerge: true })).toEqual([1, 2])
    expect(favoritesToUpload({ ...base, pendingMerge: false })).toEqual([])
  })

  it("lets the server win for the same account, so removals elsewhere stick", () => {
    expect(
      favoritesToUpload({ mirror, server: [1], userId: "anon-old", isAnonymous: true, pendingMerge: false }),
    ).toEqual([])
  })

  it("does nothing for a device copy without an owner", () => {
    expect(
      favoritesToUpload({
        mirror: { ownerId: null, ids: [1] },
        server: [],
        userId: "anon-1",
        isAnonymous: true,
        pendingMerge: false,
      }),
    ).toEqual([])
  })
})

describe("needsServerSync", () => {
  const now = 1_000_000_000_000
  const mirror = { ownerId: "user-1", ids: [1] }

  it("skips when this account was synced recently", () => {
    expect(needsServerSync({ mirror, userId: "user-1", pendingMerge: false, syncedAt: now - 1000, now })).toBe(false)
  })

  it("syncs for a pending merge, a different owner, or a stale copy", () => {
    const fresh = now - 1000
    expect(needsServerSync({ mirror, userId: "user-1", pendingMerge: true, syncedAt: fresh, now })).toBe(true)
    expect(needsServerSync({ mirror, userId: "user-2", pendingMerge: false, syncedAt: fresh, now })).toBe(true)
    expect(
      needsServerSync({ mirror, userId: "user-1", pendingMerge: false, syncedAt: now - MIRROR_REFRESH_MS, now }),
    ).toBe(true)
  })
})
