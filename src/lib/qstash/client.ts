import { Client } from "@upstash/qstash"

// Re-export priority constants for convenience
export { PRIORITY_REFRESH_HOURS, ACTIVE_PRIORITIES } from "@/lib/business/priority"

// QStash client for publishing messages
// Requires QSTASH_TOKEN environment variable
export const qstash = new Client({
  token: process.env.QSTASH_TOKEN!,
})

// Base URL for worker endpoints
// Use production domain for QStash callbacks (not deployment-specific preview URLs)
export const getBaseUrl = () => {
  // Always prefer explicit site URL (your production domain)
  if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL

  // Fallback to Vercel URL
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`

  return "http://localhost:3000"
}

// How many products to include in a single worker batch
// Each worker has 300s max. With useAntiBlock (300-1500ms delay) + ~5s scrape:
// 40 products × ~5.9s avg = ~236s (safe margin within 300s limit)
export const WORKER_BATCH_SIZE = 40

// Maintenance capacity: one batch per half hour (1,920 products/day).
export const MAX_BATCHES_PER_RUN = 1
export const CRON_FREQUENCY_MINUTES = 30

// Legacy: Batch size for QStash fan-out (used by bulk-scrape)
export const BATCH_SIZE = 100

// QStash pay-as-you-go: $1 per 100k messages. Scheduler sends 1 message per batch (WORKER_BATCH_SIZE products).
export const QSTASH_USD_PER_100K_MESSAGES = 1
