import { createAdminClient } from "@/lib/supabase/server"
import { applyUrlMoves, fetchKnownSkus, fetchVetoedSkus, planUrlMoves } from "@/lib/discovery/known-skus"
import type { DiscoveryResult, DiscoveryOptions, StoreDiscoveryConfig, DiscoveryRun } from "./types"
import { fetchProductUrlsFromSitemaps } from "./sitemap"
import { runCategoryCrawlDiscovery } from "./category-crawl"
import { getStoreConfig, getCategoryCrawlConfig, getAllStoreConfigs } from "./stores"
import { now } from "@/lib/utils"

export type { DiscoveryResult, DiscoveryOptions, StoreDiscoveryConfig }
export { getStoreConfig, getCategoryCrawlConfig, getAllStoreConfigs }

const BATCH_SIZE = 500

/**
 * Runs discovery for a specific store. Dispatches to sitemap or category crawl
 * based on available config.
 */
export async function runDiscovery(originId: number, options: DiscoveryOptions = {}): Promise<DiscoveryResult> {
  // Check if this store uses category crawl instead of sitemap
  const crawlConfig = getCategoryCrawlConfig(originId)
  if (crawlConfig) {
    return runCategoryCrawlDiscovery(originId, options)
  }

  return runSitemapDiscovery(originId, options)
}

/**
 * Runs sitemap discovery for a specific store
 * Uses SKU-based comparison for accurate deduplication
 */
export async function runSitemapDiscovery(originId: number, options: DiscoveryOptions = {}): Promise<DiscoveryResult> {
  const startTime = Date.now()
  const config = getStoreConfig(originId)

  if (!config) {
    return {
      originId,
      originName: "Unknown",
      source: "sitemap",
      urlsFound: 0,
      urlsNew: 0,
      urlsExisting: 0,
      urlsInvalid: 0,
      urlsVetoed: 0,
      urlsMoved: 0,
      errors: [`No discovery config for origin ${originId}`],
      durationMs: Date.now() - startTime,
      sampleNewUrls: [],
      sampleMovedUrls: [],
    }
  }

  const errors: string[] = []
  let urlsFound = 0
  let urlsNew = 0
  let urlsExisting = 0
  let urlsInvalid = 0
  let urlsVetoed = 0
  const newUrls: string[] = []
  let movedUrls: { from: string; to: string }[] = []

  try {
    if (options.verbose) {
      console.log(`[Discovery] Starting sitemap discovery for ${config.name}`)
      console.log(`[Discovery] Loading existing products and vetoed SKUs...`)
    }

    const [knownSkus, vetoedSkus] = await Promise.all([
      fetchKnownSkus(config),
      fetchVetoedSkus(config.originId, "[Discovery]"),
    ])

    if (options.verbose) {
      console.log(`[Discovery] Found ${knownSkus.size} existing + ${vetoedSkus.size} vetoed SKUs`)
      console.log(`[Discovery] Fetching sitemap URLs...`)
    }

    const sitemapResult = await fetchProductUrlsFromSitemaps(config.sitemapIndexUrl, config.productSitemapPatterns, {
      verbose: options.verbose,
    })

    errors.push(...sitemapResult.errors)
    urlsFound = sitemapResult.urls.length

    if (options.verbose) {
      console.log(`[Discovery] Found ${urlsFound} URLs from ${sitemapResult.sitemapsFetched} sitemaps`)
    }

    const validUrls: { url: string; sku: string }[] = []
    let skuExtractionFailed = 0

    for (const entry of sitemapResult.urls) {
      const normalized = config.urlNormalizer(entry.loc)

      if (!config.urlValidator(normalized)) {
        urlsInvalid++
        continue
      }

      const sku = config.skuExtractor(normalized)
      if (!sku) {
        skuExtractionFailed++
        urlsInvalid++
        continue
      }

      validUrls.push({ url: normalized, sku })
    }

    if (options.verbose) {
      console.log(
        `[Discovery] ${validUrls.length} valid URLs with SKUs, ${urlsInvalid} invalid (${skuExtractionFailed} SKU extraction failed)`,
      )
    }

    const newProducts: { url: string; sku: string }[] = []
    const seenSkus = new Set<string>()

    for (const { url, sku } of validUrls) {
      if (vetoedSkus.has(sku)) {
        urlsVetoed++
      } else if (knownSkus.has(sku)) {
        urlsExisting++
      } else if (seenSkus.has(sku)) {
        urlsExisting++
      } else {
        seenSkus.add(sku)
        newProducts.push({ url, sku })
      }
    }

    if (options.verbose) {
      console.log(`[Discovery] ${newProducts.length} new, ${urlsExisting} existing, ${urlsVetoed} vetoed (by SKU)`)
    }

    const productsToInsert = options.maxUrls ? newProducts.slice(0, options.maxUrls) : newProducts

    const supabase = createAdminClient()

    const moves = planUrlMoves(
      validUrls.filter(({ sku }) => !vetoedSkus.has(sku)),
      knownSkus,
    )
    const moveResult = await applyUrlMoves(supabase, moves, { dryRun: options.dryRun, logPrefix: "[Discovery]" })
    movedUrls = moveResult.moved.map(({ from, to }) => ({ from, to }))
    errors.push(...moveResult.errors)

    for (let i = 0; i < productsToInsert.length; i += BATCH_SIZE) {
      const batch = productsToInsert.slice(i, i + BATCH_SIZE)

      if (options.verbose) {
        console.log(
          `[Discovery] Inserting batch ${Math.floor(i / BATCH_SIZE) + 1}/${Math.ceil(productsToInsert.length / BATCH_SIZE)}`,
        )
      }

      if (!options.dryRun) {
        const { data: inserted, error: insertError } = await supabase
          .from("store_products")
          .upsert(
            batch.map(({ url }) => ({
              url,
              origin_id: config.originId,
              created_at: now(),
              available: true,
              priority: null, // Pending triage
            })),
            { onConflict: "url", ignoreDuplicates: true },
          )
          .select("url")

        if (insertError) {
          errors.push(`Insert error: ${insertError.message}`)
        } else {
          const insertedUrls = (inserted ?? []).map((row) => row.url).filter((url): url is string => Boolean(url))
          urlsNew += insertedUrls.length
          newUrls.push(...insertedUrls.slice(0, 10))
        }
      } else {
        urlsNew += batch.length
        newUrls.push(...batch.slice(0, 10).map((p) => p.url))
      }
    }

    if (options.verbose) {
      console.log(
        `[Discovery] Complete: ${urlsNew} new, ${movedUrls.length} moved, ${urlsExisting} existing, ${urlsVetoed} vetoed, ${urlsInvalid} invalid`,
      )
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error"
    errors.push(message)
  }

  return {
    originId: config.originId,
    originName: config.name,
    source: "sitemap",
    urlsFound,
    urlsNew,
    urlsExisting,
    urlsInvalid,
    urlsVetoed,
    urlsMoved: movedUrls.length,
    errors,
    durationMs: Date.now() - startTime,
    sampleNewUrls: newUrls.slice(0, 20),
    sampleMovedUrls: movedUrls.slice(0, 20),
  }
}

/**
 * Runs discovery for all configured stores (sitemap + category crawl)
 */
export async function runAllDiscovery(options: DiscoveryOptions = {}): Promise<DiscoveryResult[]> {
  const { sitemapConfigs, categoryCrawlConfigs } = await import("./stores")
  const results: DiscoveryResult[] = []

  for (const config of Object.values(sitemapConfigs)) {
    const result = await runSitemapDiscovery(config.originId, options)
    results.push(result)
  }

  for (const config of Object.values(categoryCrawlConfigs)) {
    const result = await runCategoryCrawlDiscovery(config.originId, options)
    results.push(result)
  }

  return results
}

/** @deprecated Use runAllDiscovery instead */
export const runAllSitemapDiscovery = runAllDiscovery

/**
 * Saves a discovery run to the database for metrics tracking
 */
export async function saveDiscoveryRun(run: DiscoveryRun): Promise<{ id: number | null; error: string | null }> {
  try {
    const supabase = createAdminClient()

    const { data, error } = await supabase
      .from("discovery_runs")
      .insert({
        origin_id: run.origin_id,
        discovery_source: run.discovery_source,
        status: run.status,
        started_at: run.started_at,
        completed_at: run.completed_at,
        urls_found: run.urls_found,
        urls_new: run.urls_new,
        urls_existing: run.urls_existing,
        urls_invalid: run.urls_invalid,
        errors: run.errors,
        metadata: run.metadata,
      })
      .select("id")
      .single()

    if (error) {
      return { id: null, error: error.message }
    }

    return { id: data?.id || null, error: null }
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error"
    return { id: null, error: message }
  }
}

/**
 * Gets discovery coverage stats for a store
 */
export async function getDiscoveryCoverage(originId: number): Promise<{
  totalProducts: number
  fromSitemap: number
  lastDiscoveryRun: string | null
  error: string | null
}> {
  try {
    const supabase = createAdminClient()

    // Get total product count for this origin
    const { count: totalCount, error: countError } = await supabase
      .from("store_products")
      .select("id", { count: "exact", head: true })
      .eq("origin_id", originId)

    if (countError) {
      return { totalProducts: 0, fromSitemap: 0, lastDiscoveryRun: null, error: countError.message }
    }

    // Get last discovery run (from any source — sitemap or category_crawl)
    const { data: lastRun, error: runError } = await supabase
      .from("discovery_runs")
      .select("completed_at")
      .eq("origin_id", originId)
      .in("discovery_source", ["sitemap", "category_crawl"])
      .eq("status", "completed")
      .order("completed_at", { ascending: false })
      .limit(1)
      .maybeSingle()

    if (runError && !runError.message.includes("does not exist")) {
      return { totalProducts: totalCount || 0, fromSitemap: 0, lastDiscoveryRun: null, error: runError.message }
    }

    return {
      totalProducts: totalCount || 0,
      fromSitemap: 0, // Would need discovery_source on store_products to track this
      lastDiscoveryRun: lastRun?.completed_at || null,
      error: null,
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error"
    return { totalProducts: 0, fromSitemap: 0, lastDiscoveryRun: null, error: message }
  }
}
