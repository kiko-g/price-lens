"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { useTranslations } from "next-intl"
import { MenuIcon, SearchIcon } from "lucide-react"

import { cn } from "@/lib/utils"
import { useUser } from "@/hooks/useUser"
import { isNavHrefActive, navItems } from "@/lib/navigation/model"
import type { NavigationItem } from "@/lib/config"
import { useNavigationSheet } from "@/contexts/NavigationSheetContext"
import { Drawer, DrawerContent, DrawerTitle, DrawerTrigger } from "@/components/ui/drawer"

import { SideMenuFooter } from "./SideMenuFooter"
import { SideMenuProfile } from "./SideMenuProfile"
import { SideMenuRecent } from "./SideMenuRecent"

type SideMenuProps = {
  onRequestSearch?: () => void
}

/**
 * Phone navigation menu. One profile row, one search field, the main destinations as large rows,
 * recently viewed products, and a quiet footer. Signed-in users open it from their avatar.
 */
export function SideMenu({ onRequestSearch }: SideMenuProps) {
  const pathname = usePathname()
  const { user, isLoading } = useUser()
  const { isOpen, setOpen } = useNavigationSheet()
  const tNav = useTranslations("nav")
  const tMenu = useTranslations("layout.navSheet")

  const close = () => setOpen(false)

  return (
    <Drawer direction="left" open={isOpen} onOpenChange={setOpen}>
      {isLoading || !user ? (
        <DrawerTrigger className="inline-flex lg:hidden" asChild>
          <button
            type="button"
            className="hover:bg-accent/60 flex size-10 cursor-pointer items-center justify-center rounded-full transition-colors active:scale-[0.95]"
            aria-label={tMenu("openMenu")}
          >
            <MenuIcon className="size-5" />
          </button>
        </DrawerTrigger>
      ) : null}

      <DrawerContent
        direction="left"
        className="w-[min(85vw,340px)] max-w-none gap-0 rounded-none border-r-0 px-2 pt-[max(0.75rem,env(safe-area-inset-top,0px))] shadow-[24px_0_60px_-30px_rgba(0,0,0,0.5)]"
      >
        <DrawerTitle className="sr-only">{tMenu("title")}</DrawerTitle>

        <SideMenuProfile isActive={isNavHrefActive("/profile", pathname)} onNavigate={close} />

        <button
          type="button"
          onClick={() => {
            close()
            onRequestSearch?.()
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
          <SideMenuRecent onNavigate={close} />
        </div>

        <SideMenuFooter onNavigate={close} />
      </DrawerContent>
    </Drawer>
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
