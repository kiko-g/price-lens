import type { ComponentType, SVGProps } from "react"

import { GlyphProfile } from "@/components/icons/lince-glyphs"
import { navigation, type NavigationItem, type NavigationKey } from "@/lib/config"

export type NavGroup = "primary" | "secondary" | "utility"
export type NavSurface = "mobile" | "desktop"

const GROUP_BY_KEY: Record<NavigationKey, NavGroup> = {
  home: "primary",
  browse: "primary",
  deals: "primary",
  favorites: "primary",
  getTheApp: "secondary",
  about: "secondary",
  admin: "utility",
}

export type NavTab = {
  key: NavigationKey | "profile"
  href: string
  icon: ComponentType<SVGProps<SVGSVGElement>>
}

const TAB_KEYS: readonly NavigationKey[] = ["home", "browse", "favorites"]

/** Phone tab bar, left to right. Profile has no entry in `navigation` because it depends on auth. */
export const bottomTabs: readonly NavTab[] = [
  ...TAB_KEYS.map((key) => {
    const item = navigation.find((entry) => entry.key === key)
    if (!item) throw new Error(`[navigation] missing tab item: ${key}`)
    return { key, href: item.href, icon: item.icon }
  }),
  { key: "profile", href: "/profile", icon: GlyphProfile },
]

export function navGroup(key: NavigationKey): NavGroup {
  return GROUP_BY_KEY[key]
}

export function navItems(surface: NavSurface, group: NavGroup): NavigationItem[] {
  return navigation.filter(
    (item) => GROUP_BY_KEY[item.key] === group && (surface === "mobile" ? item.shownOnMobile : item.shownOnDesktop),
  )
}

function pathOnly(href: string): string {
  const [path] = href.split(/[?#]/)
  if (path.length > 1 && path.endsWith("/")) return path.slice(0, -1)
  return path || "/"
}

/** Home matches only `/`; every other item also matches its subpages. */
export function isNavHrefActive(href: string, pathname: string): boolean {
  const target = pathOnly(href)
  const current = pathOnly(pathname)
  if (target === "/") return current === "/"
  return current === target || current.startsWith(`${target}/`)
}

/** Top-level tabs have nothing to go back to, so an edge swipe can open the menu instead. */
export function isRootTab(pathname: string): boolean {
  const current = pathOnly(pathname)
  return bottomTabs.some((tab) => pathOnly(tab.href) === current)
}
