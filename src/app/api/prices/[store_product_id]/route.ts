import { NextResponse } from "next/server"
import { priceQueries } from "@/lib/queries/prices"

import { createPublicClient } from "@/lib/supabase/public"

function priceResponse(data: unknown, start: number) {
  return NextResponse.json(data, {
    headers: {
      "Cache-Control": "public, max-age=60, s-maxage=300, stale-while-revalidate=300",
      "Server-Timing": `history;dur=${Math.round(performance.now() - start)}`,
    },
  })
}

export async function GET(req: Request, { params }: { params: Promise<{ store_product_id: string }> }) {
  const start = performance.now()
  try {
    const { store_product_id } = await params
    const storeProductId = Number(store_product_id)

    if (!/^\d+$/.test(store_product_id) || !Number.isSafeInteger(storeProductId) || storeProductId < 1) {
      return NextResponse.json({ error: "Invalid store_product_id" }, { status: 400 })
    }

    const url = new URL(req.url)
    const analytics = url.searchParams.get("analytics") === "true"

    if (analytics) {
      const result = await priceQueries.getPricePointsWithAnalytics(storeProductId, createPublicClient())
      if (result === null) {
        return NextResponse.json({ error: "Error fetching price points with analytics" }, { status: 500 })
      }
      return priceResponse(result, start)
    } else {
      const prices = await priceQueries.getPricePointsPerIndividualProduct(storeProductId, createPublicClient())
      if (prices === null) {
        return NextResponse.json({ error: "Error fetching price points" }, { status: 500 })
      }
      return priceResponse(prices, start)
    }
  } catch (error) {
    console.error("Error in price points route:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
