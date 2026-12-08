/**
 * @vitest-environment jsdom
 */
import type { ReactNode } from "react"
import { describe, expect, it, vi } from "vitest"
import { render } from "@testing-library/react"
import { NextIntlClientProvider } from "next-intl"

import type { StoreProduct } from "@/types"
import messages from "../../../../../messages/en.json"
import { ProductHeroDesktop } from "@/components/products/product-page/ProductHeroDesktop"
import { ProductHeroMobile } from "@/components/products/product-page/ProductHeroMobile"

vi.mock("next/image", () => ({
  default: function Image({ src, unoptimized, alt }: { src: string; unoptimized?: boolean; alt: string }) {
    // The optimizer 400s for retail hosts that are not in images.remotePatterns.
    // Product cards skip it; the product page must as well.
    const rendered = unoptimized ? src : `/_next/image?url=${encodeURIComponent(src)}&w=1920&q=75`
    return <span role="img" aria-label={alt} data-src={rendered} />
  },
}))

vi.mock("next/link", () => ({
  default: ({ children, href }: { children: ReactNode; href: string }) => <a href={href}>{children}</a>,
}))

vi.mock("@/contexts/UserContext", () => ({
  useIsAdmin: () => false,
}))

vi.mock("@/components/products/product-page/ProductActions", () => ({
  ProductActions: () => null,
}))

vi.mock("@/components/products/product-page/GoodDealOpportunityBadge", () => ({
  GoodDealOpportunityBadge: () => null,
}))

vi.mock("@/components/products/PriceFreshnessInfo", () => ({
  PriceFreshnessInfo: () => null,
}))

vi.mock("@/components/products/SupermarketChainBadge", () => ({
  SupermarketChainBadge: () => <span />,
}))

const PINGO_DOCE_IMAGE =
  "https://static.pingodoce.pt/dw/image/v2/BLJJ_PRD/on/demandware.static/-/Sites-pingo-doce-master/default/dw8cff88d2/images/large/891364.jpg?sw=500&sh=500"

const product = {
  id: 168153,
  name: "Pão de Leite",
  url: "https://www.pingodoce.pt/home/produtos/pao-de-leite.html",
  price: 1.49,
  price_recommended: 1.49,
  origin_id: 3,
  brand: "Dulca",
  image: PINGO_DOCE_IMAGE,
  available: true,
  barcode: "8413675001357",
  pack: "0.275 Kg",
  discount: 0,
  priority: 1,
  updated_at: "2026-11-09T12:30:58.835Z",
} as StoreProduct

function renderHero(node: ReactNode) {
  return render(
    <NextIntlClientProvider locale="en" messages={messages} timeZone="Europe/Lisbon">
      {node}
    </NextIntlClientProvider>,
  )
}

describe("product page image", () => {
  it.each([
    ["mobile", <ProductHeroMobile key="mobile" sp={product} />],
    ["desktop", <ProductHeroDesktop key="desktop" sp={product} />],
  ])("loads the %s photo from the store CDN", (_label, hero) => {
    const { getByRole } = renderHero(hero)
    const img = getByRole("img", { name: "Pão de Leite" })
    expect(img.getAttribute("data-src")).toBe(
      "https://static.pingodoce.pt/dw/image/v2/BLJJ_PRD/on/demandware.static/-/Sites-pingo-doce-master/default/dw8cff88d2/images/large/891364.jpg?sw=800&sh=800&sm=fit&fit=crop",
    )
    expect(img.getAttribute("data-src")).not.toContain("/_next/image")
  })
})
