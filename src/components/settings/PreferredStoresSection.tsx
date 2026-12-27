"use client"

import { useTranslations } from "next-intl"

import { usePreferredStores } from "@/hooks/usePreferredStores"
import { SupermarketChain } from "@/types/business"

import { SupermarketChainBadge, getSupermarketChainName } from "@/components/products/SupermarketChainBadge"
import { Switch } from "@/components/ui/switch"

const STORE_ORIGIN_IDS = [SupermarketChain.Continente, SupermarketChain.PingoDoce, SupermarketChain.Auchan]

export function PreferredStoresSection() {
  const { selected, toggle } = usePreferredStores()
  const t = useTranslations("profile.settings.stores")

  return (
    <section className="space-y-3" aria-labelledby="settings-stores-heading">
      <div>
        <h2 id="settings-stores-heading" className="text-base font-semibold">
          {t("title")}
        </h2>
        <p className="text-muted-foreground text-sm">{t("hint")}</p>
      </div>
      <ul className="divide-border divide-y rounded-lg border">
        {STORE_ORIGIN_IDS.map((originId) => {
          const name = getSupermarketChainName(originId) ?? ""
          const switchId = `preferred-store-${originId}`
          return (
            <li key={originId}>
              <label htmlFor={switchId} className="flex min-h-12 cursor-pointer items-center gap-3 px-3 py-2">
                <span className="flex h-6 w-24 items-center">
                  <SupermarketChainBadge originId={originId} variant="logo" className="h-5 w-auto" />
                </span>
                <span className="sr-only">{name}</span>
                <span className="flex-1" />
                <Switch id={switchId} checked={selected.includes(originId)} onCheckedChange={() => toggle(originId)} />
              </label>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
