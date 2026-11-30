import { NextRequest, NextResponse } from "next/server"
import { createPublicClient } from "@/lib/supabase/public"
import { queryStoreProductsQuick } from "@/lib/queries/store-products"
import { isStoreProductsCacheEnabled, getCachedStoreProducts, setCachedStoreProducts } from "@/lib/kv"

const CACHE_HEADERS = { "Cache-Control": "public, max-age=60, s-maxage=120, stale-while-revalidate=120" }

/**
 * GET /api/store_products/quick?q=...&limit=7
 *
 * Fast path for header/quick search. Name-only search, tracked + available,
 * no favorites. Results cached when Redis is enabled.
 */
export async function GET(req: NextRequest) {
  try {
    const q = req.nextUrl.searchParams.get("q")?.trim()
    const limitParam = req.nextUrl.searchParams.get("limit")
    const limit = Math.min(Math.max(1, parseInt(limitParam ?? "7", 10) || 7), 20)

    if (!q || q.length < 2) {
      return NextResponse.json(
        {
          data: [],
          pagination: {
            page: 1,
            limit,
            totalCount: null,
            totalPages: null,
            hasNextPage: false,
            hasPreviousPage: false,
          },
        },
        { status: 200, headers: CACHE_HEADERS },
      )
    }

    const cacheKey = `quick:${q}:${limit}`
    const cacheEnabled = isStoreProductsCacheEnabled()

    if (cacheEnabled) {
      const cached = await getCachedStoreProducts<{ data: unknown[]; pagination: unknown }>(cacheKey)
      if (cached) {
        return NextResponse.json(cached, {
          status: 200,
          headers: CACHE_HEADERS,
        })
      }
    }

    const supabase = createPublicClient()
    const result = await queryStoreProductsQuick(q, limit, supabase)

    if (result.error) {
      return NextResponse.json({ error: result.error.message }, { status: 500 })
    }

    const payload = { data: result.data, pagination: result.pagination }
    if (cacheEnabled) {
      setCachedStoreProducts(cacheKey, payload).catch(() => {})
    }

    return NextResponse.json(payload, {
      status: 200,
      headers: CACHE_HEADERS,
    })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Unknown error"
    console.error("[/api/store_products/quick] Error:", message)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
