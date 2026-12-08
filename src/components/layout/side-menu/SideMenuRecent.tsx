"use client"

import Image from "next/image"
import Link from "next/link"
import { useLocale, useTranslations } from "next-intl"
import { PackageIcon } from "lucide-react"

import { isLocale } from "@/i18n/config"
import { formatPrice } from "@/lib/i18n/format"
import { useRecentlyViewed } from "@/hooks/useRecentlyViewed"

const MAX_ROWS = 5

/** Read from localStorage only, so opening the menu costs no network or Supabase egress. */
export function SideMenuRecent({ onNavigate }: { onNavigate: () => void }) {
  const { items } = useRecentlyViewed()
  const t = useTranslations("layout.navSheet")
  const localeRaw = useLocale()
  const locale = isLocale(localeRaw) ? localeRaw : "pt"

  if (items.length === 0) return null

  return (
    <section aria-labelledby="side-menu-recent" className="mt-6">
      <h2 id="side-menu-recent" className="text-muted-foreground px-3 pb-1 text-[13px] font-medium">
        {t("recentlyViewed")}
      </h2>
      <ul className="flex flex-col">
        {items.slice(0, MAX_ROWS).map((item) => (
          <li key={item.id}>
            <Link
              href={`/products/${item.id}`}
              onClick={onNavigate}
              className="hover:bg-foreground/5 active:bg-foreground/10 flex h-12 items-center gap-3 rounded-xl px-3 transition-colors"
            >
              <span className="relative flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-white">
                {item.image ? (
                  <Image src={item.image} alt="" fill sizes="32px" className="object-contain p-0.5" unoptimized />
                ) : (
                  <PackageIcon className="size-4 text-neutral-400" />
                )}
              </span>
              <span className="min-w-0 flex-1 truncate text-[15px]">{item.name}</span>
              <span className="text-muted-foreground shrink-0 text-[13px] tabular-nums">
                {formatPrice(item.price, locale)}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
