"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { useState } from "react"
import { useFormatter, useTranslations } from "next-intl"
import { PanelLeftCloseIcon, PanelLeftOpenIcon } from "lucide-react"

import { cn } from "@/lib/utils"
import { APP_SIDEBAR_COOKIE } from "@/lib/app-shell"
import { isNavHrefActive, navItems } from "@/lib/navigation/model"
import { useCanAccessAdmin } from "@/contexts/UserContext"
import { useUser } from "@/hooks/useUser"
import { useMediaQuery } from "@/hooks/useMediaQuery"
import { useLivePulse } from "@/hooks/useLivePulse"

import { GlyphAdmin, GlyphProfile } from "@/components/icons/lince-glyphs"
import { LogoLink } from "@/components/layout/LogoLink"
import { ThemeToggle } from "@/components/layout/ThemeToggle"
import { LanguageToggle } from "@/components/layout/LanguageToggle"

const COOKIE_MAX_AGE = 60 * 60 * 24 * 365

type AppSidebarProps = {
  /** Read from the cookie on the server so the first paint matches the persisted state. */
  defaultCollapsed?: boolean
}

/**
 * Desktop (lg+) app shell sidebar — the Lince HUD. Mobile keeps the bottom nav + navigation sheet.
 * Sticky, full-height, collapsible to an icon rail; state persisted in a cookie.
 */
export function AppSidebar({ defaultCollapsed = false }: AppSidebarProps) {
  const pathname = usePathname()
  const [collapsed, setCollapsed] = useState(defaultCollapsed)
  const canAccessAdmin = useCanAccessAdmin()
  const { user, isAnonymous } = useUser()
  const tNav = useTranslations("nav")
  const tSidebar = useTranslations("layout.sidebar")

  const handleToggle = () => {
    const next = !collapsed
    setCollapsed(next)
    document.cookie = `${APP_SIDEBAR_COOKIE}=${next ? "1" : "0"}; path=/; max-age=${COOKIE_MAX_AGE}; samesite=lax`
  }

  const exploreItems = navItems("desktop", "primary")
  const accountItems = navItems("desktop", "secondary")
  const isActive = (href: string) => isNavHrefActive(href, pathname)

  return (
    <aside
      data-collapsed={collapsed ? "" : undefined}
      className={cn(
        "bg-sidebar text-sidebar-foreground border-sidebar-border sticky top-0 z-40 hidden h-dvh shrink-0 flex-col border-r pt-[env(safe-area-inset-top,0px)] transition-[width] duration-200 ease-linear lg:flex",
        collapsed ? "w-16" : "w-64",
      )}
    >
      <div className={cn("flex items-center gap-2 px-4 pt-5 pb-4", collapsed && "justify-center px-0")}>
        <LogoLink
          markOnly={collapsed}
          withEyebrow
          markClassName="size-9"
          className={cn(!collapsed && "flex-1 md:justify-start")}
        />
        {!collapsed && <SidebarToggle collapsed={collapsed} onToggle={handleToggle} label={tSidebar("collapse")} />}
      </div>

      <nav aria-label={tSidebar("primary")} className="flex flex-1 flex-col gap-5 overflow-y-auto px-3 pt-2 pb-3">
        <SidebarSection label={tSidebar("explore")} collapsed={collapsed}>
          {exploreItems.map((item) => (
            <SidebarItem
              key={item.href}
              href={item.href}
              icon={item.icon}
              label={tNav(item.key)}
              isActive={isActive(item.href)}
              collapsed={collapsed}
            />
          ))}
        </SidebarSection>

        <SidebarSection label={tSidebar("account")} collapsed={collapsed}>
          <SidebarItem
            href={user && !isAnonymous ? "/profile" : "/login"}
            icon={GlyphProfile}
            label={tNav("profile")}
            isActive={isActive("/profile")}
            collapsed={collapsed}
          />
          {accountItems.map((item) => (
            <SidebarItem
              key={item.href}
              href={item.href}
              icon={item.icon}
              label={tNav(item.key)}
              isActive={isActive(item.href)}
              collapsed={collapsed}
            />
          ))}
        </SidebarSection>

        {canAccessAdmin && (
          <SidebarSection label={tSidebar("staff")} collapsed={collapsed}>
            <SidebarItem
              href="/admin"
              icon={GlyphAdmin}
              label={tNav("admin")}
              isActive={pathname.startsWith("/admin")}
              collapsed={collapsed}
            />
          </SidebarSection>
        )}
      </nav>

      <div className={cn("flex flex-col gap-3 px-3 pb-3", collapsed && "items-center")}>
        {collapsed ? (
          <>
            <SidebarToggle collapsed={collapsed} onToggle={handleToggle} label={tSidebar("expand")} />
            <ThemeToggle size="icon" variant="ghost" />
          </>
        ) : (
          <>
            <div className="flex items-center justify-between gap-2 px-1">
              <span className="text-muted-foreground text-xs font-medium">{tSidebar("preferences")}</span>
              <div className="flex items-center gap-1">
                <LanguageToggle variant="compact" />
                <ThemeToggle size="icon" variant="ghost" />
              </div>
            </div>
            <LivePulseCard />
          </>
        )}
      </div>
    </aside>
  )
}

function LivePulseCard() {
  const tSidebar = useTranslations("layout.sidebar")
  const format = useFormatter()
  const visible = useMediaQuery("(min-width: 64rem)")
  const { data, isError } = useLivePulse(visible)

  return (
    <div className="bg-foreground/[0.04] flex flex-col gap-1.5 rounded-xl p-3">
      <div className="eyebrow text-muted-foreground flex items-center gap-2">
        <span className="relative flex size-1.5">
          <span className="bg-primary absolute inline-flex size-full animate-ping rounded-full opacity-60 motion-reduce:hidden" />
          <span className="bg-primary ember-glow relative inline-flex size-1.5 rounded-full" />
        </span>
        {tSidebar("live")}
      </div>
      {isError ? (
        <p className="text-muted-foreground text-xs">{tSidebar("liveUnavailable")}</p>
      ) : data ? (
        <>
          <p className="text-foreground text-xs leading-snug tabular-nums">
            {tSidebar("livePulse", {
              products: format.number(data.totalProducts),
              drops: format.number(data.priceDropsToday),
            })}
          </p>
          <p className="text-muted-foreground text-[11px] leading-none">
            {data.computedAt && format.dateTime(new Date(data.computedAt), "dateTime")}
          </p>
        </>
      ) : (
        <div className="flex flex-col gap-1.5">
          <div className="bg-muted h-3 w-40 animate-pulse" />
          <div className="bg-muted h-2.5 w-24 animate-pulse" />
        </div>
      )}
    </div>
  )
}

function SidebarSection({
  label,
  collapsed,
  children,
}: {
  label: string
  collapsed: boolean
  children: React.ReactNode
}) {
  return (
    <div className="flex flex-col gap-0.5">
      {!collapsed && <span className="text-muted-foreground px-3 pb-1 text-xs font-medium">{label}</span>}
      {children}
    </div>
  )
}

function SidebarToggle({ collapsed, onToggle, label }: { collapsed: boolean; onToggle: () => void; label: string }) {
  const Icon = collapsed ? PanelLeftOpenIcon : PanelLeftCloseIcon
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={label}
      aria-expanded={!collapsed}
      title={label}
      className="text-muted-foreground hover:bg-foreground/5 hover:text-foreground flex size-8 shrink-0 items-center justify-center rounded-lg transition-colors"
    >
      <Icon className="size-4" />
    </button>
  )
}

type SidebarItemProps = {
  href: string
  icon: React.ComponentType<React.SVGProps<SVGSVGElement>>
  label: string
  isActive: boolean
  collapsed: boolean
}

function SidebarItem({ href, icon: Icon, label, isActive, collapsed }: SidebarItemProps) {
  return (
    <Link
      href={href}
      aria-label={label}
      aria-current={isActive ? "page" : undefined}
      title={collapsed ? label : undefined}
      className={cn(
        "flex h-9 items-center gap-3 rounded-xl text-sm transition-colors",
        collapsed ? "justify-center px-0" : "px-3",
        isActive
          ? "bg-foreground/[0.07] text-foreground font-medium"
          : "text-sidebar-foreground/75 hover:bg-foreground/5 hover:text-foreground",
      )}
    >
      <Icon className={cn("size-[18px] shrink-0", isActive ? "text-primary" : "text-muted-foreground")} />
      {!collapsed && <span className="truncate">{label}</span>}
    </Link>
  )
}
