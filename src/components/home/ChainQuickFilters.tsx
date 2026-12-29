"use client"

import Link from "next/link"
import { useLocale, useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import { SupermarketChainBadge } from "@/components/products/SupermarketChainBadge"
import type { PerStoreStats } from "@/lib/queries/home-stats"
import { isLocale, toLocaleTag } from "@/i18n/config"

export function ChainQuickFilters({ perStore, className }: { perStore: PerStoreStats[]; className?: string }) {
  const localeRaw = useLocale()
  const tag = toLocaleTag(isLocale(localeRaw) ? localeRaw : "pt")
  const formatCount = (n: number) => n.toLocaleString(tag)
  const t = useTranslations("home.chainFilters")
  if (perStore.length === 0) return null

  return (
    <div className={cn("grid w-full gap-2", className)}>
      {perStore.map((store) => (
        <Link
          key={store.originId}
          href={`/products?origin=${store.originId}`}
          className="bg-card hover:border-primary/50 hover:bg-accent flex min-h-17 items-center justify-between gap-3 rounded-xl border px-4 py-3 transition-colors"
        >
          <SupermarketChainBadge originId={store.originId} variant="logo" className="h-5 w-auto max-w-28" />
          <div className="flex min-w-0 flex-col items-end text-right">
            <span className="text-sm leading-snug font-bold tabular-nums">{formatCount(store.total)}</span>
            <span className="text-muted-foreground text-xs">{t("products")}</span>
            {store.onDiscount > 0 && (
              <span className="text-success text-xs leading-tight font-semibold">
                {t("onSale", { count: formatCount(store.onDiscount) })}
              </span>
            )}
          </div>
        </Link>
      ))}
    </div>
  )
}
