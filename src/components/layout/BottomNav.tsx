"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import { useUser } from "@/hooks/useUser"
import { bottomTabs, isNavHrefActive } from "@/lib/navigation/model"

import { GlyphScan, GlyphSearch } from "@/components/icons/lince-glyphs"
import { BarcodeScanButton } from "@/components/scan"
import { SearchContainer } from "@/components/layout/search"

const CAPSULE =
  "bg-card/85 ring-foreground/[0.06] pointer-events-auto flex items-center rounded-full p-1 shadow-[0_8px_30px_-10px_rgba(0,0,0,0.35)] ring-1 backdrop-blur-xl backdrop-saturate-150"

export function BottomNav() {
  const pathname = usePathname()
  const { user, isAnonymous } = useUser()
  const tNav = useTranslations("nav")
  const tBottom = useTranslations("layout.bottomNav")
  const tHeader = useTranslations("layout.header")

  return (
    <nav className="flex items-center gap-2 px-3 pt-2 pb-2" aria-label={tBottom("primary")}>
      <div className={cn(CAPSULE, "min-w-0 flex-1")}>
        {bottomTabs.map((item) => {
          const isActive = isNavHrefActive(item.href, pathname)
          const resolvedHref = item.href === "/profile" && (!user || isAnonymous) ? "/login" : item.href
          const label = tNav(item.key)
          return (
            <Link
              key={item.key}
              href={resolvedHref}
              aria-label={label}
              aria-current={isActive ? "page" : undefined}
              className={cn(
                "flex h-12 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-full transition-colors duration-200",
                isActive ? "bg-foreground/[0.07] text-foreground" : "text-muted-foreground active:bg-foreground/5",
              )}
            >
              <item.icon className={cn("size-5 shrink-0", isActive && "text-primary")} />
              <span className="text-[10px] leading-tight font-medium max-[380px]:hidden">{label}</span>
            </Link>
          )
        })}
      </div>

      <div className={cn(CAPSULE, "shrink-0")}>
        <SearchContainer registerKeyboardShortcut={false}>
          <button
            type="button"
            className="text-foreground active:bg-foreground/5 flex size-12 items-center justify-center rounded-full transition-colors"
            aria-label={tHeader("searchProducts")}
          >
            <GlyphSearch className="size-5" />
          </button>
        </SearchContainer>
        <BarcodeScanButton>
          <button
            type="button"
            className="text-primary active:bg-foreground/5 flex size-12 items-center justify-center rounded-full transition-colors"
            aria-label={tBottom("scan")}
          >
            <GlyphScan className="size-5" />
          </button>
        </BarcodeScanButton>
      </div>
    </nav>
  )
}
