import Image from "next/image"
import Link from "next/link"
import { useTranslations } from "next-intl"

import { cn } from "@/lib/utils"
import { formatDiscountPercentWithMinus } from "@/lib/business/product"
import { PRICE_PLACEHOLDER, formatEuroCompact, formatEuroPerMajorUnit } from "@/lib/i18n/formatting-glyphs"

import type { StoreProduct } from "@/types"

import { Badge } from "@/components/ui/badge"
import { GoodDealOpportunityBadge } from "@/components/products/product-page/GoodDealOpportunityBadge"
import { SupermarketChainBadge } from "@/components/products/SupermarketChainBadge"
import { PriceFreshnessInfo } from "@/components/products/PriceFreshnessInfo"
import { ProductActions } from "@/components/products/product-page/ProductActions"
import { VoltaDepositLabel } from "@/components/products/VoltaDepositLabel"
import { resolveImageUrlForPage } from "@/components/products/product-page/ProductHeroDesktop"

import { WifiOffIcon } from "lucide-react"

interface ProductHeroMobileProps {
  sp: StoreProduct
}

export function ProductHeroMobile({ sp }: ProductHeroMobileProps) {
  const isPriceNotSet = !sp.price_recommended && !sp.price
  const hasDiscount = sp.price_recommended && sp.price && sp.price_recommended !== sp.price
  const isPriceRecommendedNotSet = !sp.price_recommended && sp.price
  const isPriceEqualToRecommended = sp.price_recommended && sp.price && sp.price_recommended === sp.price
  const isNormalPrice = isPriceRecommendedNotSet || isPriceEqualToRecommended
  const tHero = useTranslations("products.hero")

  return (
    <article className="flex w-full flex-col gap-2 md:hidden">
      {/* Full-width product image */}
      <div className="relative aspect-6/5 w-full max-w-md overflow-hidden rounded-lg border bg-white">
        {sp.image ? (
          <Image
            fill
            unoptimized
            src={resolveImageUrlForPage(sp.image, 800)}
            alt={sp.name}
            className={cn(
              "max-h-full max-w-full object-contain object-center",
              sp.available ? "opacity-100" : "cursor-not-allowed opacity-80 grayscale-80",
            )}
            sizes="100vw"
            priority={true}
          />
        ) : (
          <div className="bg-muted flex h-full w-full items-center justify-center">
            <p className="text-muted-foreground">{tHero("noImage")}</p>
          </div>
        )}

        {!sp.available && (
          <div className="absolute top-3 right-3 z-10">
            <Badge variant="dark" size="md" className="w-fit">
              <WifiOffIcon className="h-4 w-4" />
              {tHero("notAvailable")}
            </Badge>
          </div>
        )}

        <div className="absolute top-3 left-3 z-10">
          <GoodDealOpportunityBadge sp={sp} />
        </div>
      </div>

      {/* Brand + Store badge row */}
      <div className="flex flex-wrap items-center gap-2">
        {sp.brand && (
          <Link href={`/products?q=${encodeURIComponent(sp.brand)}`}>
            <Badge variant="blue" size="sm" roundedness="sm">
              {sp.brand}
            </Badge>
          </Link>
        )}

        <Link
          href={sp.url}
          target="_blank"
          rel="noreferrer noopener"
          className="border-border inline-flex rounded-full border px-2 py-0.5 [--background:var(--color-white)] [--foreground:var(--base-800)] dark:border-transparent dark:bg-white dark:hover:bg-white/90"
        >
          <SupermarketChainBadge originId={sp?.origin_id} variant="logo" />
        </Link>
      </div>

      {/* Product Name and Pack size */}
      <div className="flex flex-col gap-0">
        <h1 className="line-clamp-3 text-xl leading-6 font-bold">{sp.name}</h1>
        {sp.pack && <p className="text-muted-foreground line-clamp-2 text-sm">{sp.pack}</p>}
      </div>

      {/* Price row + freshness share one line: tight price cluster left, “Verified …” uses remaining width on the right */}
      <div className="flex w-full flex-wrap items-center gap-x-2 gap-y-0">
        <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1.5">
          {hasDiscount ? (
            <>
              <span className="text-xl font-bold text-green-700 dark:text-green-600">
                {formatEuroCompact(sp.price!)}
              </span>
              <span className="text-muted-foreground text-base line-through">
                {formatEuroCompact(sp.price_recommended!)}
              </span>
            </>
          ) : null}

          {isNormalPrice ? (
            <span className="text-base-700 dark:text-base-200 text-xl font-bold">{formatEuroCompact(sp.price)}</span>
          ) : null}

          {isPriceNotSet ? (
            <span className="text-base-700 dark:text-base-200 text-lg font-bold">{PRICE_PLACEHOLDER}</span>
          ) : null}

          {sp.discount ? (
            <Badge variant="discount" size="xs" roundedness="sm" className="w-fit">
              {formatDiscountPercentWithMinus(sp.discount)}
            </Badge>
          ) : null}

          {sp.price_per_major_unit && sp.major_unit ? (
            <Badge variant="price-per-unit" size="xs" roundedness="sm" className="w-fit shrink-0">
              {formatEuroPerMajorUnit(sp.price_per_major_unit, sp.major_unit)}
            </Badge>
          ) : null}
        </div>

        {sp.deposit_amount && sp.deposit_amount > 0 ? (
          <VoltaDepositLabel depositAmount={sp.deposit_amount} size="xs" />
        ) : null}

        {sp.updated_at ? (
          <div className="w-fit shrink-0 self-center">
            <PriceFreshnessInfo updatedAt={sp.updated_at} priority={sp.priority} />
          </div>
        ) : null}
      </div>

      {/* Actions */}
      <ProductActions sp={sp} />
    </article>
  )
}
