"use client"

import { useSyncExternalStore } from "react"
import { useTranslations } from "next-intl"
import { WifiOffIcon } from "lucide-react"

function subscribe(update: () => void) {
  window.addEventListener("online", update)
  window.addEventListener("offline", update)
  return () => {
    window.removeEventListener("online", update)
    window.removeEventListener("offline", update)
  }
}

export function OfflineNotice() {
  const offline = useSyncExternalStore(
    subscribe,
    () => !navigator.onLine,
    () => false,
  )
  const t = useTranslations("errors.offline")
  const search = useTranslations("search")
  if (!offline) return null
  return (
    <aside
      role="status"
      className="bg-muted text-foreground flex flex-wrap items-center justify-center gap-x-3 px-4 py-1 text-sm"
    >
      <span className="inline-flex items-center gap-2">
        <WifiOffIcon className="size-4" aria-hidden />
        {t("title")}
      </span>
      <a className="inline-flex min-h-11 items-center font-medium underline" href="/offline">
        {search("savedPrices")}
      </a>
    </aside>
  )
}
