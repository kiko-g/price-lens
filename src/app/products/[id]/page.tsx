import { cache } from "react"
import { Metadata } from "next"
import { notFound, redirect } from "next/navigation"
import { getTranslations } from "next-intl/server"

import { STORE_NAMES } from "@/types/business"
import { siteConfig, pageMetadataFromKey } from "@/lib/config"
import { getProductDetail } from "@/lib/queries/product-detail"
import { getStoreProductSuccessor } from "@/lib/queries/successors"
import { extractProductIdFromSlug, generateProductSlug } from "@/lib/business/product"

import { StoreProductPage } from "@/components/products/StoreProductPage"

interface PageProps {
  params: Promise<{ id: string }>
}

/** A missing successor only means no redirect, so lookup failures render the delisted page. */
async function findSuccessor(storeProductId: number): Promise<number | null> {
  try {
    return await getStoreProductSuccessor(storeProductId)
  } catch (error) {
    console.error(`[ProductPage] successor lookup failed for ${storeProductId}:`, error)
    return null
  }
}

const getProduct = cache(async (idParam: string) => {
  const productId = extractProductIdFromSlug(idParam)
  if (!productId) return null

  return getProductDetail(String(productId))
})

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id: idParam } = await params
  const storeProduct = await getProduct(idParam)

  if (!storeProduct) {
    return pageMetadataFromKey("productNotFound")
  }

  const t = await getTranslations("products.pdp.metadata")

  // Generate canonical URL with full slug for SEO
  const canonicalSlug = generateProductSlug(storeProduct)
  const canonicalUrl = `${siteConfig.url}/products/${storeProduct.id}-${canonicalSlug}`

  // Build OG title and description
  const storeName = storeProduct.origin_id ? STORE_NAMES[storeProduct.origin_id] : null
  const brandText = storeProduct.brand ? `${storeProduct.brand} ` : ""
  const title = `${brandText}${storeProduct.name}${storeName ? ` @ ${storeName}` : ""}`

  // Build rich description
  const discountPercentage = storeProduct.discount ? Math.round(storeProduct.discount * 1000) / 10 : null
  const descParts: string[] = []
  if (storeProduct.price) {
    const priceText = `${storeProduct.price.toFixed(2)}€${discountPercentage ? ` (-${discountPercentage}%)` : ""}`
    descParts.push(priceText)
  }
  if (storeProduct.pack) descParts.push(storeProduct.pack)
  if (storeProduct.category) descParts.push(storeProduct.category)
  const description = descParts.length > 0 ? descParts.join(" · ") : t("viewDetails")

  // Use product-specific OG image route with product image, prices, etc.
  const ogImageUrl = `${siteConfig.url}/products/${storeProduct.id}/og`

  return {
    title,
    description,
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      title,
      description,
      url: canonicalUrl,
      images: [{ url: ogImageUrl, width: 1200, height: 630 }],
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogImageUrl],
    },
  }
}

export default async function ProductPage({ params }: PageProps) {
  const { id: idParam } = await params
  const storeProduct = await getProduct(idParam)

  if (!storeProduct) {
    notFound()
  }

  if (!storeProduct.available) {
    const successorId = await findSuccessor(storeProduct.id)
    // Temporary: the link is dropped if the old listing comes back.
    if (successorId) redirect(`/products/${successorId}`)
  }

  return (
    <div className="relative flex w-full flex-col items-center justify-start gap-4 p-4">
      {storeProduct.priority != null && storeProduct.priority > 0 && (
        <link rel="preload" as="fetch" href={`/api/prices/${storeProduct.id}?analytics=true`} crossOrigin="anonymous" />
      )}
      <StoreProductPage sp={storeProduct} />
    </div>
  )
}
