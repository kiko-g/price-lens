import "server-only"
import { unstable_cache } from "next/cache"
import { createPublicClient } from "@/lib/supabase/public"
import { getCachedStoreProducts, isStoreProductsCacheEnabled, setCachedStoreProducts } from "@/lib/kv"
import {
  generateQueryKey,
  queryStoreProducts,
  type StoreProductsQueryParams,
  type StoreProductsQueryResult,
} from "./store-products"

const firstPage = { pagination: { page: 1, limit: 20 } }
const firstPageKey = JSON.stringify(generateQueryKey(firstPage))
const readFirstPage = unstable_cache(
  async () => {
    const result = await queryStoreProducts(firstPage, createPublicClient())
    if (result.error) throw new Error(result.error.message)
    return result
  },
  ["public-catalog-first-page-v1"],
  { revalidate: 60, tags: ["catalog-first-page"] },
)

/** Called only with public browse filters. Favorites are added by the API after this read. */
export async function readCatalogPage(params: StoreProductsQueryParams): Promise<StoreProductsQueryResult> {
  const key = JSON.stringify(generateQueryKey(params))
  if (key === firstPageKey) return readFirstPage()
  const cacheEnabled = isStoreProductsCacheEnabled()
  if (cacheEnabled) {
    const hit = await getCachedStoreProducts<StoreProductsQueryResult>(key)
    if (hit) return hit
  }
  const result = await queryStoreProducts(params, createPublicClient())
  if (result.error) throw new Error(result.error.message)
  if (cacheEnabled) void setCachedStoreProducts(key, result).catch(() => {})
  return result
}
