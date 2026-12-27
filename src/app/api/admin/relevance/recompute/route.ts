import { NextResponse } from "next/server"
import { computeStoreProductRelevance } from "@/lib/queries/relevance"

export const maxDuration = 120

/** POST /api/admin/relevance/recompute — manual relevance run from /admin/relevance. */
export async function POST() {
  try {
    const run = await computeStoreProductRelevance()
    return NextResponse.json(run)
  } catch (error) {
    console.error("[relevance/recompute] Failed:", error)
    return NextResponse.json({ error: error instanceof Error ? error.message : "Unknown error" }, { status: 500 })
  }
}
