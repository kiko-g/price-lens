"use client"

import { useState } from "react"
import { useTranslations } from "next-intl"
import { ChevronDownIcon, StoreIcon } from "lucide-react"

import { DEAL_ORIGINS } from "@/lib/business/deals"
import { cn } from "@/lib/utils"

import { Button } from "@/components/ui/button"
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer"
import { SupermarketChainBadge, getSupermarketChainName } from "@/components/products/SupermarketChainBadge"

/** Uniform height; width is `w-40` on desktop row, `w-full` in the mobile drawer. */
const STORE_CHIP_BASE =
  "inline-flex h-11 items-center gap-2.5 rounded-lg border px-3 text-left text-sm font-medium transition-colors"

type Props = {
  originId: number | undefined
  onSelect: (originId: number | null) => void
}

export function DealsStoreFilter({ originId, onSelect }: Props) {
  const t = useTranslations("deals.filters")
  const [drawerOpen, setDrawerOpen] = useState(false)
  const selectedLabel = (originId != null && getSupermarketChainName(originId)) || t("allStores")

  const select = (next: number | null) => {
    onSelect(next)
    setDrawerOpen(false)
  }

  const renderChip = (chipOriginId: number | null, opts?: { fullWidth?: boolean }) => {
    const active = (originId ?? null) === chipOriginId
    const label = chipOriginId === null ? t("allStores") : (getSupermarketChainName(chipOriginId) ?? "")
    return (
      <button
        key={chipOriginId ?? "all"}
        type="button"
        aria-label={label}
        aria-pressed={active}
        onClick={() => select(chipOriginId)}
        className={cn(
          STORE_CHIP_BASE,
          opts?.fullWidth ? "w-full" : "w-40 shrink-0",
          active
            ? "border-primary bg-primary/10 text-foreground ring-primary/25 shadow-sm ring-1"
            : "border-border bg-muted/20 text-muted-foreground hover:bg-muted/40 hover:text-foreground",
          chipOriginId !== null && "pl-2.5",
        )}
      >
        {chipOriginId !== null ? (
          <SupermarketChainBadge
            originId={chipOriginId}
            variant="logo"
            className="h-6! w-auto! max-w-[108px]! rounded-sm"
          />
        ) : (
          <span className="min-w-0 flex-1 truncate leading-tight">{label}</span>
        )}
      </button>
    )
  }

  const chips = (opts?: { fullWidth?: boolean }) => [null, ...DEAL_ORIGINS].map((id) => renderChip(id, opts))

  return (
    <>
      <div className="hidden flex-wrap gap-2 lg:flex">{chips()}</div>

      <div className="lg:hidden">
        <Drawer open={drawerOpen} onOpenChange={setDrawerOpen}>
          <DrawerTrigger asChild>
            <Button
              type="button"
              variant="outline"
              className="h-11 w-full justify-between gap-3 rounded-lg px-3 font-medium"
              aria-label={t("mobileTriggerHint")}
            >
              <span className="flex min-w-0 flex-1 items-center gap-2.5 text-left">
                {originId != null ? (
                  <span className="flex size-8 shrink-0 items-center justify-center [&_img]:object-contain">
                    <SupermarketChainBadge originId={originId} variant="logoSmall" />
                  </span>
                ) : (
                  <span className="bg-muted text-muted-foreground flex size-8 shrink-0 items-center justify-center rounded-md">
                    <StoreIcon className="size-4" aria-hidden />
                  </span>
                )}
                <span className="truncate">{selectedLabel}</span>
              </span>
              <ChevronDownIcon className="text-muted-foreground size-4 shrink-0 opacity-70" aria-hidden />
            </Button>
          </DrawerTrigger>
          <DrawerContent>
            <DrawerHeader className="text-left">
              <DrawerTitle>{t("drawerTitle")}</DrawerTitle>
              <DrawerDescription>{t("drawerDescription")}</DrawerDescription>
            </DrawerHeader>
            <div className="flex max-h-[min(60vh,28rem)] flex-col gap-2 overflow-y-auto px-4 pb-2">
              {chips({ fullWidth: true })}
            </div>
            <DrawerFooter className="pt-2">
              <DrawerClose asChild>
                <Button type="button" variant="secondary" className="w-full">
                  {t("drawerClose")}
                </Button>
              </DrawerClose>
            </DrawerFooter>
          </DrawerContent>
        </Drawer>
      </div>
    </>
  )
}
