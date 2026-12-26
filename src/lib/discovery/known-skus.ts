import type { SupabaseClient } from "@supabase/supabase-js"
import { createAdminClient } from "@/lib/supabase/server"
import { fetchAll } from "@/lib/supabase/fetch-all"

/** A run moves at most this many listings, so a normalizer change cannot rewrite a whole store at once. */
export const MAX_URL_MOVES_PER_RUN = 200

export type KnownListing = { id: number; url: string; normalizedUrl: string }

/** Store SKU → its listing, or `null` when several listings share the SKU (never moved automatically). */
export type KnownSkus = Map<string, KnownListing | null>

export type FoundUrl = { url: string; sku: string }

export type UrlMove = { id: number; sku: string; from: string; to: string }

type SkuConfig = {
  originId: number
  urlNormalizer: (url: string) => string
  skuExtractor: (url: string) => string | null
}

/** Throws on read errors: treating every SKU as unknown would insert the whole store again. */
export async function fetchKnownSkus(config: SkuConfig): Promise<KnownSkus> {
  const supabase = createAdminClient()
  const { data, error } = await fetchAll(
    () =>
      supabase
        .from("store_products")
        .select("id, url")
        .eq("origin_id", config.originId)
        .not("url", "is", null)
        .order("id", { ascending: true }),
    { maxPages: 500 },
  )
  if (error) throw new Error(`Failed to load existing listings: ${error.message}`)

  const known: KnownSkus = new Map()
  for (const row of data) {
    if (!row.url) continue
    const normalizedUrl = config.urlNormalizer(row.url)
    const sku = config.skuExtractor(normalizedUrl)
    if (!sku) continue
    known.set(sku, known.has(sku) ? null : { id: row.id, url: row.url, normalizedUrl })
  }
  return known
}

export async function fetchVetoedSkus(originId: number, logPrefix: string): Promise<Set<string>> {
  const supabase = createAdminClient()
  const { data, error } = await fetchAll(() =>
    supabase.from("vetoed_store_skus").select("sku").eq("origin_id", originId).order("sku", { ascending: true }),
  )
  if (error) {
    console.error(`${logPrefix} Failed to load vetoed SKUs, skipping veto check:`, error)
    return new Set()
  }
  return new Set(data.map((row) => row.sku))
}

/**
 * Listings whose store SKU now lives at a different URL. Skips ambiguous SKUs, URLs already held by
 * another listing, and SKUs that appear at two different new URLs in the same run.
 */
export function planUrlMoves(found: FoundUrl[], known: KnownSkus): UrlMove[] {
  const takenUrls = new Set<string>()
  for (const listing of known.values()) {
    if (listing) takenUrls.add(listing.normalizedUrl)
  }

  const moves = new Map<number, UrlMove>()
  const conflicting = new Set<number>()
  for (const { url, sku } of found) {
    const listing = known.get(sku)
    if (!listing || listing.normalizedUrl === url || takenUrls.has(url)) continue
    const planned = moves.get(listing.id)
    if (planned && planned.to !== url) conflicting.add(listing.id)
    else moves.set(listing.id, { id: listing.id, sku, from: listing.url, to: url })
  }
  return [...moves.values()].filter((move) => !conflicting.has(move.id))
}

/**
 * Points each listing at its new URL and clears its scrape state so the scheduler rechecks it soon.
 * The update matches the old URL too, so a listing edited since planning is left alone.
 */
export async function applyUrlMoves(
  supabase: SupabaseClient,
  moves: UrlMove[],
  options: { dryRun?: boolean; logPrefix: string },
): Promise<{ moved: UrlMove[]; errors: string[] }> {
  const moved: UrlMove[] = []
  const errors: string[] = []
  for (const move of moves.slice(0, MAX_URL_MOVES_PER_RUN)) {
    if (options.dryRun) {
      moved.push(move)
      continue
    }
    const { error } = await supabase
      .from("store_products")
      .update({ url: move.to, scraped_at: null, last_http_status: null })
      .eq("id", move.id)
      .eq("url", move.from)
    if (error) {
      console.error(`${options.logPrefix} URL move failed for listing ${move.id}:`, error)
      errors.push(`URL move ${move.id}: ${error.message}`)
    } else {
      moved.push(move)
    }
  }
  if (moves.length > MAX_URL_MOVES_PER_RUN) {
    console.warn(`${options.logPrefix} ${moves.length - MAX_URL_MOVES_PER_RUN} URL moves deferred to the next run`)
  }
  return { moved, errors }
}
