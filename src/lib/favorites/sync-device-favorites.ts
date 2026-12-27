import axios from "axios"
import type { User } from "@supabase/supabase-js"

import {
  consumePendingMerge,
  favoritesToUpload,
  markPendingMerge,
  needsServerSync,
  readFavoritesMirror,
  readMirrorSyncedAt,
  writeFavoritesMirror,
  writeMirrorSyncedAt,
} from "@/lib/favorites/local-mirror"

/** Matches the cap in POST /api/favorites/bulk. */
const UPLOAD_CHUNK_SIZE = 500

async function uploadFavorites(ids: number[]): Promise<number> {
  let added = 0
  for (let start = 0; start < ids.length; start += UPLOAD_CHUNK_SIZE) {
    const chunk = ids.slice(start, start + UPLOAD_CHUNK_SIZE)
    const response = await axios.post<{ added: number }>("/api/favorites/bulk", { store_product_ids: chunk })
    added += response.data.added
  }
  return added
}

/**
 * Reconciles this device's copy of favourites with the signed-in account.
 * Resolves to the number of favourites restored or merged into the account.
 * The device copy is only overwritten after the account is up to date, so a failed
 * upload is retried on the next page load.
 */
export async function syncDeviceFavorites(user: User, now: number): Promise<number> {
  const pendingMerge = consumePendingMerge()
  const mirror = readFavoritesMirror()
  if (!needsServerSync({ mirror, userId: user.id, pendingMerge, syncedAt: readMirrorSyncedAt(), now })) return 0

  try {
    const { data } = await axios.get<{ ids: number[] }>("/api/favorites/ids")
    const upload = favoritesToUpload({
      mirror,
      server: data.ids,
      userId: user.id,
      isAnonymous: user.is_anonymous === true,
      pendingMerge,
    })
    const added = upload.length > 0 ? await uploadFavorites(upload) : 0

    writeFavoritesMirror({ ownerId: user.id, ids: [...data.ids, ...upload] })
    writeMirrorSyncedAt(now)
    return added
  } catch (error) {
    if (pendingMerge) markPendingMerge()
    throw error
  }
}
