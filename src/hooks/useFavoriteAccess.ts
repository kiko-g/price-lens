"use client"

import { useCallback } from "react"
import { useRouter } from "next/navigation"
import { useTranslations } from "next-intl"
import { toast } from "sonner"
import type { User } from "@supabase/supabase-js"

import { useEnsureUser } from "@/contexts/UserContext"
import { isIosBrowserTab } from "@/lib/app-shell"
import {
  BACKUP_NUDGE_THRESHOLD,
  addToFavoritesMirror,
  dismissBackupNudge,
  isBackupNudgeDismissed,
  removeFromFavoritesMirror,
} from "@/lib/favorites/local-mirror"

const BACKUP_TOAST_DURATION_MS = 10_000

/**
 * Favouriting without an account: `resolveUser` creates an anonymous user on first use
 * (null when that is unavailable, so the caller can offer sign-in instead), and
 * `recordFavoriteChange` keeps the device copy current and offers a backup once.
 */
export function useFavoriteAccess() {
  const resolveUser = useEnsureUser()
  const router = useRouter()
  const t = useTranslations("toasts.favorites")

  const recordFavoriteChange = useCallback(
    (user: User, storeProductId: number, favorited: boolean) => {
      const mirror = favorited
        ? addToFavoritesMirror(user.id, storeProductId)
        : removeFromFavoritesMirror(user.id, storeProductId)

      if (!favorited || !user.is_anonymous) return
      if (mirror.ids.length < BACKUP_NUDGE_THRESHOLD || isBackupNudgeDismissed()) return

      dismissBackupNudge()
      toast(t("backupTitle"), {
        description: isIosBrowserTab() ? t("backupBodyIos") : t("backupBody"),
        duration: BACKUP_TOAST_DURATION_MS,
        action: { label: t("backupAction"), onClick: () => router.push("/login?next=/favorites") },
      })
    },
    [router, t],
  )

  return { resolveUser, recordFavoriteChange }
}
