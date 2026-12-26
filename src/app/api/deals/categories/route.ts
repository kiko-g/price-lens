import { NextRequest, NextResponse } from "next/server"
import { createPublicClient } from "@/lib/supabase/public"
import { queryDealCategoryCounts } from "@/lib/queries/deals-feed"
import { parseDealMinDiscount, parseDealOrigin } from "@/lib/business/deals"

/**
 * GET /api/deals/categories — deal counts per top-level category, for the /deals chips.
 * Query params: origin, min (same meaning as /api/deals).
 */
export async function GET(req: NextRequest) {
  try {
    const params = req.nextUrl.searchParams
    const data = await queryDealCategoryCounts(
      { originId: parseDealOrigin(params.get("origin")), minDiscount: parseDealMinDiscount(params.get("min")) },
      createPublicClient(),
    )
    return NextResponse.json(
      { data },
      { headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600" } },
    )
  } catch (error) {
    console.error("[/api/deals/categories] Error:", error)
    return NextResponse.json({ error: error instanceof Error ? error.message : "Unknown error" }, { status: 500 })
  }
}
