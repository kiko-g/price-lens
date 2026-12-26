import { NextRequest, NextResponse } from "next/server"
import {
  runDiscovery,
  runAllDiscovery,
  getDiscoveryCoverage,
  getAllStoreConfigs,
  saveDiscoveryRun,
} from "@/lib/discovery"
import { createAdminClient } from "@/lib/supabase/server"
import type { SupabaseClient } from "@supabase/supabase-js"
import { now } from "@/lib/utils"
import type { DiscoveryResult, DiscoveryRun } from "@/lib/discovery/types"

export const maxDuration = 300 // 5 minutes for sitemap fetching

/** Hard ceiling on new listings inserted per store per run; `max` can only lower it. */
const DISCOVERY_MAX_NEW_PER_RUN = 2_000

function parseMaxUrls(value: unknown): number {
  const parsed = typeof value === "number" ? value : parseInt(String(value ?? ""), 10)
  if (!Number.isFinite(parsed) || parsed <= 0) return DISCOVERY_MAX_NEW_PER_RUN
  return Math.min(parsed, DISCOVERY_MAX_NEW_PER_RUN)
}

/** A source that lists no products is broken (blocked or redesigned), even without an error. */
function runStatus(result: DiscoveryResult): DiscoveryRun["status"] {
  if (result.urlsFound === 0) return "failed"
  return result.errors.length > 0 && result.urlsNew === 0 && result.urlsMoved === 0 ? "failed" : "completed"
}

async function recordRun(result: DiscoveryResult, startedAt: string, dryRun: boolean) {
  const run: DiscoveryRun = {
    origin_id: result.originId,
    discovery_source: result.source,
    status: runStatus(result),
    started_at: startedAt,
    completed_at: now(),
    urls_found: result.urlsFound,
    urls_new: result.urlsNew,
    urls_existing: result.urlsExisting,
    urls_invalid: result.urlsInvalid,
    errors: result.errors,
    metadata: { dryRun, urlsMoved: result.urlsMoved, sampleMovedUrls: result.sampleMovedUrls },
  }
  try {
    const { error } = await saveDiscoveryRun(run)
    if (error) console.error(`[discovery] Failed to save run for origin ${result.originId}:`, error)
  } catch (err) {
    console.error(`[discovery] Failed to save run for origin ${result.originId}:`, err)
  }
}

/**
 * GET /api/admin/discovery
 *
 * Actions:
 * - ?action=status - Get discovery status and coverage for all stores
 * - ?action=run&origin=1 - Run discovery for a specific store
 * - ?action=run&origin=all - Run discovery for all stores
 * - ?action=run&origin=1&dry=true - Dry run (don't insert)
 * - ?action=run&origin=1&max=150 - Insert at most 150 new listings (weekly cron)
 */
export async function GET(req: NextRequest) {
  try {
    const searchParams = req.nextUrl.searchParams
    const action = searchParams.get("action") || "status"
    const originParam = searchParams.get("origin")
    const dryRun = searchParams.get("dry") === "true"
    const verbose = searchParams.get("verbose") === "true"
    const maxUrls = parseMaxUrls(searchParams.get("max"))

    if (action === "status") {
      const configs = getAllStoreConfigs()
      const supabase = createAdminClient()

      const [storeStats, triageStats] = await Promise.all([
        Promise.all(
          configs.map(async (config) => {
            const coverage = await getDiscoveryCoverage(config.originId)
            return {
              originId: config.originId,
              name: config.name,
              sitemapIndexUrl: config.sitemapIndexUrl,
              ...coverage,
            }
          }),
        ),
        getTriageStats(supabase, configs),
      ])

      return NextResponse.json({
        stores: storeStats,
        availableOrigins: configs.map((c) => ({ id: c.originId, name: c.name })),
        triage: triageStats,
      })
    }

    if (action === "run") {
      if (!originParam) {
        return NextResponse.json(
          { error: "Missing origin parameter. Use ?origin=1, ?origin=2, or ?origin=all" },
          { status: 400 },
        )
      }

      const options = { dryRun, verbose, maxUrls }

      if (originParam === "all") {
        const startedAt = now()
        const results = await runAllDiscovery(options)

        for (const result of results) {
          await recordRun(result, startedAt, dryRun)
        }

        const totalNew = results.reduce((sum, r) => sum + r.urlsNew, 0)
        const totalFound = results.reduce((sum, r) => sum + r.urlsFound, 0)
        const totalVetoed = results.reduce((sum, r) => sum + r.urlsVetoed, 0)

        return NextResponse.json({
          message: dryRun
            ? `Dry run complete. Would discover ${totalNew} new products from ${totalFound} URLs (${totalVetoed} vetoed).`
            : `Discovery complete. Found ${totalNew} new products from ${totalFound} URLs (${totalVetoed} vetoed).`,
          dryRun,
          results,
        })
      }

      // Run for specific store (auto-dispatches to sitemap or category crawl)
      const originId = parseInt(originParam, 10)
      if (isNaN(originId)) {
        return NextResponse.json({ error: "Invalid origin ID" }, { status: 400 })
      }

      const startedAt = now()
      const result = await runDiscovery(originId, options)

      await recordRun(result, startedAt, dryRun)

      return NextResponse.json(
        {
          message: dryRun
            ? `Dry run complete for ${result.originName}. Would discover ${result.urlsNew} new products.`
            : `Discovery complete for ${result.originName}. Found ${result.urlsNew} new products, moved ${result.urlsMoved} URLs.`,
          dryRun,
          result,
        },
        { status: runStatus(result) === "failed" ? 500 : 200 },
      )
    }

    return NextResponse.json({ error: "Invalid action. Use ?action=status or ?action=run" }, { status: 400 })
  } catch (error) {
    console.error("Discovery API error:", error)
    return NextResponse.json(
      { error: "Discovery failed", details: error instanceof Error ? error.message : "Unknown" },
      { status: 500 },
    )
  }
}

/**
 * POST /api/admin/discovery
 *
 * Same as GET but for programmatic triggering
 * Body: { origin: number | "all", dryRun?: boolean, maxUrls?: number }
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const { origin, dryRun = false, verbose = false } = body
    const maxUrls = parseMaxUrls(body.maxUrls)

    if (!origin) {
      return NextResponse.json({ error: "Missing origin in body" }, { status: 400 })
    }

    const options = { dryRun, verbose, maxUrls }

    if (origin === "all") {
      const startedAt = now()
      const results = await runAllDiscovery(options)

      for (const result of results) {
        await recordRun(result, startedAt, dryRun)
      }

      return NextResponse.json({ results, dryRun })
    }

    const originId = typeof origin === "number" ? origin : parseInt(origin, 10)
    if (isNaN(originId)) {
      return NextResponse.json({ error: "Invalid origin ID" }, { status: 400 })
    }

    const startedAt = now()
    const result = await runDiscovery(originId, options)

    await recordRun(result, startedAt, dryRun)

    return NextResponse.json({ result, dryRun }, { status: runStatus(result) === "failed" ? 500 : 200 })
  } catch (error) {
    console.error("Discovery API error:", error)
    return NextResponse.json(
      { error: "Discovery failed", details: error instanceof Error ? error.message : "Unknown" },
      { status: 500 },
    )
  }
}

async function getTriageStats(supabase: SupabaseClient, configs: { originId: number; name: string }[]) {
  const vetoedCountPromises = configs.map((config) =>
    supabase
      .from("vetoed_store_skus")
      .select("*", { count: "exact", head: true })
      .eq("origin_id", config.originId)
      .then((res) => ({ originId: config.originId, count: res.count ?? 0 })),
  )

  const parkedCountPromises = configs.map((config) =>
    supabase
      .from("store_products")
      .select("*", { count: "exact", head: true })
      .eq("priority_source", "unmapped")
      .eq("origin_id", config.originId)
      .then((res) => ({ originId: config.originId, count: res.count ?? 0 })),
  )

  const [untriagedRes, parkedRes, ...restCounts] = await Promise.all([
    supabase.from("store_products").select("*", { count: "exact", head: true }).is("priority", null).is("name", null),
    supabase.from("store_products").select("*", { count: "exact", head: true }).eq("priority_source", "unmapped"),
    ...vetoedCountPromises,
    ...parkedCountPromises,
  ])

  const vetoedCounts = restCounts.slice(0, configs.length)
  const parkedCounts = restCounts.slice(configs.length)

  const vetoedByOrigin: Record<number, number> = {}
  for (const { originId, count } of vetoedCounts) {
    vetoedByOrigin[originId] = count
  }

  const parkedByOrigin: Record<number, number> = {}
  for (const { originId, count } of parkedCounts) {
    parkedByOrigin[originId] = count
  }

  return {
    untriagedCount: untriagedRes.count ?? 0,
    totalVetoed: vetoedCounts.reduce((sum, v) => sum + v.count, 0),
    vetoedByOrigin,
    parkedCount: parkedRes.count ?? 0,
    parkedByOrigin,
  }
}
