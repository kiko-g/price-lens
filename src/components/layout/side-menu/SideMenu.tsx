"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { useRef, useState } from "react"
import { useTranslations } from "next-intl"
import { MenuIcon, SearchIcon } from "lucide-react"

import { cn } from "@/lib/utils"
import { useUser } from "@/hooks/useUser"
import { isNavHrefActive, navItems } from "@/lib/navigation/model"
import type { NavigationItem } from "@/lib/config"
import { SIDE_MENU_PANEL_ID, SIDE_MENU_SCRIM_ID } from "@/lib/pwa/shell-motion"
import { useNavigationSheet } from "@/contexts/NavigationSheetContext"
import { SearchContainer } from "@/components/layout/search"

import { SideMenuFooter } from "./SideMenuFooter"
import { SideMenuProfile } from "./SideMenuProfile"
import { SideMenuRecent } from "./SideMenuRecent"
import { useSideMenuMotion } from "./useSideMenuMotion"

/** Header button for signed-out visitors. Signed-in users open the menu from their avatar. */
export function SideMenuTrigger() {
  const { user, isLoading } = useUser()
  const { isOpen, openSheet } = useNavigationSheet()
  const tMenu = useTranslations("layout.navSheet")

  if (user && !isLoading) return null

  return (
    <button
      type="button"
      onClick={openSheet}
      aria-label={tMenu("openMenu")}
      aria-expanded={isOpen}
      aria-controls={SIDE_MENU_PANEL_ID}
      className="hover:bg-accent/60 flex size-10 cursor-pointer items-center justify-center rounded-full transition-colors active:scale-[0.95] lg:hidden"
    >
      <MenuIcon className="size-5" />
    </button>
  )
}

/**
 * Phone navigation menu. It sits fixed under the app shell; opening it slides the page
 * right to reveal it, ChatGPT-style. Must render outside `[data-app-shell]`.
 */
export function SideMenu() {
  const pathname = usePathname()
  const { isOpen, setOpen } = useNavigationSheet()
  const [searchOpen, setSearchOpen] = useState(false)
  const panelRef = useRef<HTMLDivElement>(null)
  const scrimRef = useRef<HTMLDivElement>(null)
  const tNav = useTranslations("nav")
  const tMenu = useTranslations("layout.navSheet")
  const tHeader = useTranslations("layout.header")

  useSideMenuMotion(isOpen, setOpen, panelRef, scrimRef)
  const close = () => setOpen(false)

  return (
    <>
      <div
        ref={panelRef}
        id={SIDE_MENU_PANEL_ID}
        role="dialog"
        aria-modal="true"
        aria-label={tMenu("title")}
        tabIndex={-1}
        className="bg-background invisible fixed inset-y-0 left-0 z-0 flex w-[min(85vw,340px)] flex-col px-2 pt-[max(0.75rem,env(safe-area-inset-top,0px))] outline-none data-[revealed]:visible lg:hidden"
      >
        <SideMenuProfile isActive={isNavHrefActive("/profile", pathname)} onNavigate={close} />

        <button
          type="button"
          onClick={() => {
            close()
            setSearchOpen(true)
          }}
          className="bg-foreground/5 hover:bg-foreground/10 text-muted-foreground mx-1 mt-2 flex h-11 items-center gap-2.5 rounded-full px-4 text-left text-[15px] transition-colors"
        >
          <SearchIcon className="size-4 shrink-0" />
          <span>{tMenu("searchProducts")}</span>
        </button>

        <div className="drawer-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain pt-4 pb-4">
          <nav aria-label={tMenu("title")} className="flex flex-col gap-0.5">
            {navItems("mobile", "primary").map((item) => (
              <SideMenuRow
                key={item.key}
                item={item}
                label={tNav(item.key)}
                isActive={isNavHrefActive(item.href, pathname)}
                onNavigate={close}
              />
            ))}
          </nav>
          <SideMenuRecent key={pathname} onNavigate={close} />
        </div>

        <SideMenuFooter onNavigate={close} />
      </div>

      <div
        ref={scrimRef}
        id={SIDE_MENU_SCRIM_ID}
        aria-hidden
        onClick={close}
        className={cn(
          "invisible fixed inset-0 z-[2] touch-none bg-black opacity-0 data-[revealed]:visible lg:hidden",
          !isOpen && "pointer-events-none",
        )}
      />

      <SearchContainer open={searchOpen} onOpenChange={setSearchOpen} registerKeyboardShortcut={false}>
        <button type="button" tabIndex={-1} className="sr-only" aria-hidden>
          {tHeader("openSearchFromMenu")}
        </button>
      </SearchContainer>
    </>
  )
}

function SideMenuRow({
  item,
  label,
  isActive,
  onNavigate,
}: {
  item: NavigationItem
  label: string
  isActive: boolean
  onNavigate: () => void
}) {
  return (
    <Link
      href={item.href}
      onClick={onNavigate}
      aria-current={isActive ? "page" : undefined}
      className={cn(
        "flex h-[52px] items-center gap-3.5 rounded-2xl px-3 text-[17px] transition-colors",
        isActive ? "bg-foreground/[0.07] font-medium" : "hover:bg-foreground/5 active:bg-foreground/10",
      )}
    >
      <item.icon className={cn("size-5 shrink-0", isActive ? "text-primary" : "text-muted-foreground")} />
      <span>{label}</span>
    </Link>
  )
}
