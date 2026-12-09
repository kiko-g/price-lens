import { describe, expect, it } from "vitest"

import { bottomTabs, isNavHrefActive, isRootTab, navItems } from "@/lib/navigation/model"

const keys = (items: { key: string }[]) => items.map((item) => item.key)

describe("navigation model", () => {
  it("groups the same destinations for phone and desktop", () => {
    expect(keys(navItems("mobile", "primary"))).toEqual(["home", "browse", "deals", "favorites"])
    expect(keys(navItems("desktop", "primary"))).toEqual(["home", "browse", "deals", "favorites"])
  })

  it("keeps Get the App off desktop and admin off both surfaces", () => {
    expect(keys(navItems("mobile", "secondary"))).toEqual(["getTheApp", "about"])
    expect(keys(navItems("desktop", "secondary"))).toEqual(["about"])
    expect(navItems("mobile", "utility")).toEqual([])
    expect(navItems("desktop", "utility")).toEqual([])
  })

  it("orders the phone tab bar home, browse, favorites, profile", () => {
    expect(keys([...bottomTabs])).toEqual(["home", "browse", "favorites", "profile"])
  })

  it("matches home exactly and other items by prefix", () => {
    expect(isNavHrefActive("/", "/")).toBe(true)
    expect(isNavHrefActive("/", "/products")).toBe(false)
    expect(isNavHrefActive("/products", "/products/123")).toBe(true)
    expect(isNavHrefActive("/products?sort=price", "/products")).toBe(true)
    expect(isNavHrefActive("/products", "/productsx")).toBe(false)
  })

  it("treats only the tab pages as root tabs", () => {
    expect(isRootTab("/")).toBe(true)
    expect(isRootTab("/products")).toBe(true)
    expect(isRootTab("/products?discounted=true")).toBe(true)
    expect(isRootTab("/favorites/")).toBe(true)
    expect(isRootTab("/profile")).toBe(true)
    expect(isRootTab("/products/123")).toBe(false)
    expect(isRootTab("/deals")).toBe(false)
    expect(isRootTab("/about")).toBe(false)
  })
})
