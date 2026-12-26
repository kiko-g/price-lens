/**
 * Device copy of the visitor's favourite product IDs, tagged with the account it came from.
 *
 * Anonymous accounts live only in this browser's session cookie. If that session is
 * lost but this copy survives, the favourites are re-uploaded to the new anonymous
 * account. It is also how favourites follow an anonymous visitor into an existing
 * Google account (see `markPendingMerge`).
 */

const MIRROR_KEY = "lince:favorites:v1"
const PENDING_MERGE_KEY = "lince:favorites:pending-merge:v1"
const BACKUP_NUDGE_KEY = "lince:favorites:backup-nudge-dismissed:v1"
const SYNCED_AT_KEY = "lince:favorites:synced-at:v1"

/** Picks up favourites changed on other devices without fetching every ID on each page load. */
export const MIRROR_REFRESH_MS = 24 * 60 * 60 * 1000

/** Enough favourites that losing them would hurt, so offering a backup is not noise. */
export const BACKUP_NUDGE_THRESHOLD = 3

export type FavoritesMirror = {
  ownerId: string | null
  ids: number[]
}

const EMPTY_MIRROR: FavoritesMirror = { ownerId: null, ids: [] }

function storage(): Storage | null {
  if (typeof window === "undefined") return null
  try {
    return window.localStorage
  } catch {
    // localStorage blocked (private browsing or storage disabled)
    return null
  }
}

function writeKey(key: string, value: string | null): void {
  const store = storage()
  if (!store) return
  try {
    if (value === null) store.removeItem(key)
    else store.setItem(key, value)
  } catch {
    // storage quota exceeded or blocked; the server copy remains the source of truth
  }
}

function uniqueIds(ids: readonly unknown[]): number[] {
  return [...new Set(ids.filter((id): id is number => Number.isInteger(id) && (id as number) > 0))]
}

export function readFavoritesMirror(): FavoritesMirror {
  const raw = storage()?.getItem(MIRROR_KEY)
  if (!raw) return EMPTY_MIRROR
  try {
    const parsed = JSON.parse(raw) as Partial<FavoritesMirror> | null
    if (!parsed || !Array.isArray(parsed.ids)) return EMPTY_MIRROR
    return { ownerId: typeof parsed.ownerId === "string" ? parsed.ownerId : null, ids: uniqueIds(parsed.ids) }
  } catch (error) {
    console.error("[favoritesMirror] Corrupt mirror, discarding:", error)
    writeKey(MIRROR_KEY, null)
    return EMPTY_MIRROR
  }
}

export function writeFavoritesMirror(mirror: FavoritesMirror): void {
  writeKey(MIRROR_KEY, JSON.stringify({ ownerId: mirror.ownerId, ids: uniqueIds(mirror.ids) }))
}

export function addToFavoritesMirror(ownerId: string, id: number): FavoritesMirror {
  const next = { ownerId, ids: uniqueIds([...readFavoritesMirror().ids, id]) }
  writeFavoritesMirror(next)
  return next
}

export function removeFromFavoritesMirror(ownerId: string, id: number): FavoritesMirror {
  const next = { ownerId, ids: readFavoritesMirror().ids.filter((existing) => existing !== id) }
  writeFavoritesMirror(next)
  return next
}

/** Explicit sign-out on a possibly shared device must not resurrect favourites. */
export function clearFavoritesMirror(): void {
  writeKey(MIRROR_KEY, null)
  writeKey(PENDING_MERGE_KEY, null)
  writeKey(SYNCED_AT_KEY, null)
}

export function readMirrorSyncedAt(): number {
  const value = Number(storage()?.getItem(SYNCED_AT_KEY))
  return Number.isFinite(value) ? value : 0
}

export function writeMirrorSyncedAt(at: number): void {
  writeKey(SYNCED_AT_KEY, String(at))
}

export function needsServerSync(params: {
  mirror: FavoritesMirror
  userId: string
  pendingMerge: boolean
  syncedAt: number
  now: number
}): boolean {
  const { mirror, userId, pendingMerge, syncedAt, now } = params
  return pendingMerge || mirror.ownerId !== userId || now - syncedAt >= MIRROR_REFRESH_MS
}

/** Set right before an anonymous visitor signs in with Google, so their favourites follow them. */
export function markPendingMerge(): void {
  writeKey(PENDING_MERGE_KEY, "1")
}

/** Call right before starting Google sign-in from this device. */
export function markPendingMergeIfFavorites(): void {
  if (readFavoritesMirror().ids.length > 0) markPendingMerge()
}

export function consumePendingMerge(): boolean {
  const pending = storage()?.getItem(PENDING_MERGE_KEY) === "1"
  if (pending) writeKey(PENDING_MERGE_KEY, null)
  return pending
}

export function isBackupNudgeDismissed(): boolean {
  return storage()?.getItem(BACKUP_NUDGE_KEY) === "1"
}

export function dismissBackupNudge(): void {
  writeKey(BACKUP_NUDGE_KEY, "1")
}

/**
 * Device favourites to upload once a session exists.
 * - Pending merge: the anonymous visitor just signed in with Google; add what the account lacks.
 * - A new anonymous account replaced the one this copy came from: the session was lost, restore.
 * - Otherwise the server wins, so a removal made on another device is not undone here.
 */
export function favoritesToUpload(params: {
  mirror: FavoritesMirror
  server: readonly number[]
  userId: string
  isAnonymous: boolean
  pendingMerge: boolean
}): number[] {
  const { mirror, server, userId, isAnonymous, pendingMerge } = params
  const sessionReplaced = isAnonymous && mirror.ownerId !== null && mirror.ownerId !== userId
  if (!pendingMerge && !sessionReplaced) return []
  const onServer = new Set(server)
  return mirror.ids.filter((id) => !onServer.has(id))
}
