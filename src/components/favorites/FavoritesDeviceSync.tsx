"use client"

import { useEffect, useRef } from "react"
import { useRouter } from "next/navigation"
import { useQueryClient } from "@tanstack/react-query"

import { useUserContext } from "@/contexts/UserContext"
import { readFavoritesMirror } from "@/lib/favorites/local-mirror"
import { syncDeviceFavorites } from "@/lib/favorites/sync-device-favorites"

/**
 * Restores favourites saved on this device when the anonymous session was lost, and
 * merges them into a Google account after sign-in. Renders nothing.
 */
export function FavoritesDeviceSync() {
  const { user, isLoading, ensureUser } = useUserContext()
  const queryClient = useQueryClient()
  const router = useRouter()
  const restoreRequested = useRef(false)
  const syncedUserId = useRef<string | null>(null)

  useEffect(() => {
    if (isLoading) return

    if (!user) {
      if (restoreRequested.current || readFavoritesMirror().ids.length === 0) return
      restoreRequested.current = true
      void ensureUser()
      return
    }

    if (syncedUserId.current === user.id) return
    syncedUserId.current = user.id

    syncDeviceFavorites(user, Date.now())
      .then((added) => {
        if (added === 0) return
        // Restores are rare and change favourite flags across product grids too.
        queryClient.invalidateQueries()
        router.refresh()
      })
      .catch((error) => {
        console.error("[FavoritesDeviceSync] sync failed:", error)
      })
  }, [user, isLoading, ensureUser, queryClient, router])

  return null
}
