import { StoreOrigin } from "@/lib/scrapers/types"

/**
 * Configuration for a store's sitemap discovery
 */
export interface StoreDiscoveryConfig {
  originId: StoreOrigin
  name: string
  baseUrl: string
  sitemapIndexUrl: string
  productSitemapPatterns: RegExp[]
  urlValidator: (url: string) => boolean
  urlNormalizer: (url: string) => string
  /**
   * Extracts a unique product identifier (SKU) from a URL.
   * Used for deduplication since the same product can have different URL slugs.
   * Returns null if SKU cannot be extracted.
   */
  skuExtractor: (url: string) => string | null
}

/**
 * Configuration for a store's category crawl discovery (e.g. SFCC Search-UpdateGrid)
 */
export interface CategoryCrawlConfig {
  originId: StoreOrigin
  name: string
  baseUrl: string
  categoryListUrl: string
  searchEndpoint: string
  categoryIdPattern: RegExp
  productUrlPattern: RegExp
  /** Only crawl L1 categories (fewest underscore segments) to avoid duplicates */
  l1SegmentCount: number
  pageSize: number
  delayMs: number
  urlValidator: (url: string) => boolean
  urlNormalizer: (url: string) => string
  skuExtractor: (url: string) => string | null
  /** Extracts store categories from a product URL (avoids needing to scrape for category info) */
  categoryExtractor?: (url: string) => { category: string | null; category2: string | null; category3: string | null }
}

/**
 * A single URL entry from a sitemap
 */
export interface SitemapUrl {
  loc: string
  lastmod?: string
  changefreq?: string
  priority?: string
}

/**
 * Result of parsing a sitemap
 */
export interface SitemapParseResult {
  urls: SitemapUrl[]
  errors: string[]
}

/**
 * Result of fetching a sitemap index
 */
export interface SitemapIndexResult {
  sitemaps: {
    loc: string
    lastmod?: string
  }[]
  errors: string[]
}

/**
 * Discovery source types
 */
export type DiscoverySource = "sitemap" | "category_crawl" | "search" | "manual" | "barcode_crossref"

/**
 * Status of a discovery run
 */
export type DiscoveryRunStatus = "running" | "completed" | "failed" | "cancelled"

/**
 * Record of a discovery run for metrics
 */
export interface DiscoveryRun {
  id?: number
  origin_id: number
  discovery_source: DiscoverySource
  status: DiscoveryRunStatus
  started_at: string
  completed_at?: string | null
  urls_found: number
  urls_new: number
  urls_existing: number
  urls_invalid: number
  errors: string[]
  metadata?: Record<string, unknown>
}

/**
 * Result of a discovery operation
 */
export interface DiscoveryResult {
  originId: number
  originName: string
  source: DiscoverySource
  urlsFound: number
  urlsNew: number
  urlsExisting: number
  urlsInvalid: number
  urlsVetoed: number
  /** Known store SKUs found at a new URL; their listing now points there. */
  urlsMoved: number
  errors: string[]
  durationMs: number
  sampleNewUrls: string[]
  sampleMovedUrls: { from: string; to: string }[]
}

/**
 * Options for running discovery
 */
export interface DiscoveryOptions {
  dryRun?: boolean
  maxUrls?: number
  verbose?: boolean
}
