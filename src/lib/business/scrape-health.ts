import type { SupabaseClient } from "@supabase/supabase-js"
import { ACTIVE_PRIORITIES } from "@/lib/business/priority"
import { fetchBlockedLimitedOrigins, resolveScrapeCoverage } from "@/lib/business/scrape-coverage"
import {
  BLOCK_COOLDOWN_HOURS,
  LIMITED_ORIGIN_MAX_PER_RUN,
  LIMITED_ORIGINS,
  MAX_DEMAND_IDS_PER_QUERY,
  SCRAPING_ORIGINS,
  type RefreshPolicy,
} from "@/lib/business/scrape-policy"
import { STORE_NAMES } from "@/types/business"
import type { Database } from "@/types/supabase"

const HOUR_MS = 60 * 60 * 1000
const LOOKBACK_HOURS = 2
const SUCCESS_RATE_WARN = 70
const SUCCESS_RATE_CRITICAL = 30
/** A product counts as overdue once it misses its interval by more than this. */
const OVERDUE_LENIENCE_HOURS = 24
const OVERDUE_WARN = 25
const OVERDUE_CRITICAL = 50
const DEMAND_FRESH_HOURS = 48
const DEMAND_FRESH_WARN = 80
const DEMAND_FRESH_CRITICAL = 50
const MIN_DEMAND_SAMPLE = 5
const HTTP_403_THRESHOLD = 10
const REMINDER_INTERVAL_MS = 24 * HOUR_MS

export type Severity = "ok" | "warn" | "critical"

export type HealthAlert = {
  severity: Exclude<Severity, "ok">
  signal: string
  message: string
}

export type HealthReport = {
  severity: Severity
  alerts: HealthAlert[]
  /** Informational only — limited stores never raise alerts. */
  limited: { store: string; note: string }[]
  policy: RefreshPolicy | null
}

export type HealthNotificationState = {
  severity: Severity
  signature: string
  notifiedAt: string
}

export type NotificationDecision = "alert" | "resolved" | null

export const HEALTH_CONFIG = {
  lookbackHours: LOOKBACK_HOURS,
  successRateWarn: SUCCESS_RATE_WARN,
  successRateCritical: SUCCESS_RATE_CRITICAL,
  overdueLenienceHours: OVERDUE_LENIENCE_HOURS,
  overdueWarn: OVERDUE_WARN,
  overdueCritical: OVERDUE_CRITICAL,
  demandFreshHours: DEMAND_FRESH_HOURS,
  demandFreshWarn: DEMAND_FRESH_WARN,
  demandFreshCritical: DEMAND_FRESH_CRITICAL,
  http403Threshold: HTTP_403_THRESHOLD,
} as const

function storeName(originId: number): string {
  return STORE_NAMES[originId] ?? `Origin ${originId}`
}

export function overallSeverity(alerts: HealthAlert[]): Severity {
  if (alerts.some((a) => a.severity === "critical")) return "critical"
  if (alerts.some((a) => a.severity === "warn")) return "warn"
  return "ok"
}

/** Identifies which problems are active, ignoring the percentages that drift between runs. */
export function alertSignature(alerts: HealthAlert[]): string {
  return alerts
    .map((a) => `${a.signal}:${a.severity}`)
    .sort()
    .join("|")
}

/** Email on a new or changed problem, once a day while it persists, and once when it clears. */
export function decideNotification(
  previous: HealthNotificationState | null,
  severity: Severity,
  signature: string,
  now: Date,
): NotificationDecision {
  if (severity === "ok") {
    return previous && previous.severity !== "ok" ? "resolved" : null
  }
  if (!previous || previous.severity !== severity || previous.signature !== signature) {
    return "alert"
  }
  const sinceLast = now.getTime() - new Date(previous.notifiedAt).getTime()
  return sinceLast >= REMINDER_INTERVAL_MS ? "alert" : null
}

function gradeBelow(value: number, warn: number, critical: number): HealthAlert["severity"] | null {
  if (value < critical) return "critical"
  if (value < warn) return "warn"
  return null
}

function gradeAbove(value: number, warn: number, critical: number): HealthAlert["severity"] | null {
  if (value > critical) return "critical"
  if (value > warn) return "warn"
  return null
}

async function checkSuccessRate(supabase: SupabaseClient<Database>, now: Date): Promise<HealthAlert[]> {
  const cutoff = new Date(now.getTime() - LOOKBACK_HOURS * HOUR_MS).toISOString()
  const { data, error } = await supabase.from("scrape_runs").select("total, success").gte("started_at", cutoff)

  if (error) {
    return [{ severity: "warn", signal: "scrape_runs_query", message: `Could not read scrape_runs: ${error.message}` }]
  }
  if (!data?.length) {
    return [
      {
        severity: "critical",
        signal: "no_scrape_runs",
        message: `No scrape runs found in the last ${LOOKBACK_HOURS} hours — scheduler may be down`,
      },
    ]
  }

  const total = data.reduce((sum, r) => sum + (r.total ?? 0), 0)
  const success = data.reduce((sum, r) => sum + (r.success ?? 0), 0)
  const rate = total > 0 ? (success / total) * 100 : 0
  const severity = gradeBelow(rate, SUCCESS_RATE_WARN, SUCCESS_RATE_CRITICAL)
  if (!severity) return []

  return [
    {
      severity,
      signal: "success_rate",
      message: `Scrape success rate is ${rate.toFixed(1)}% (${success}/${total}) over the last ${LOOKBACK_HOURS}h`,
    },
  ]
}

async function checkOverdue(
  supabase: SupabaseClient<Database>,
  now: Date,
  originId: number,
  refreshHours: Record<number, number>,
): Promise<HealthAlert[]> {
  const overdueConditions = ACTIVE_PRIORITIES.flatMap((priority) => {
    const hours = refreshHours[priority]
    if (!hours) return []
    const cutoff = new Date(now.getTime() - (hours + OVERDUE_LENIENCE_HOURS) * HOUR_MS).toISOString()
    return [`and(priority.eq.${priority},or(updated_at.lt.${cutoff},updated_at.is.null))`]
  })

  const tracked = () =>
    supabase
      .from("store_products")
      .select("id", { count: "exact", head: true })
      .eq("origin_id", originId)
      .eq("available", true)
      .in("priority", [...ACTIVE_PRIORITIES])
      .not("url", "is", null)

  const [totalResult, overdueResult] = await Promise.all([tracked(), tracked().or(overdueConditions.join(","))])
  const error = totalResult.error ?? overdueResult.error
  if (error) {
    return [
      {
        severity: "warn",
        signal: `overdue_query_${originId}`,
        message: `${storeName(originId)}: could not count overdue products: ${error.message}`,
      },
    ]
  }

  const total = totalResult.count ?? 0
  if (total < 10) return []

  const overdue = overdueResult.count ?? 0
  const overduePct = (overdue / total) * 100
  const severity = gradeAbove(overduePct, OVERDUE_WARN, OVERDUE_CRITICAL)
  if (!severity) return []

  return [
    {
      severity,
      signal: `overdue_${originId}`,
      message: `${storeName(originId)}: ${overduePct.toFixed(1)}% of ${total} tracked products are past their refresh interval`,
    },
  ]
}

async function checkDemandFreshness(
  supabase: SupabaseClient<Database>,
  now: Date,
  demandIds: number[],
): Promise<HealthAlert[]> {
  if (demandIds.length === 0) return []

  const freshCutoff = new Date(now.getTime() - DEMAND_FRESH_HOURS * HOUR_MS).toISOString()
  const demand = () =>
    supabase
      .from("store_products")
      .select("id", { count: "exact", head: true })
      .in("id", demandIds.slice(0, MAX_DEMAND_IDS_PER_QUERY))
      .in("origin_id", [...SCRAPING_ORIGINS])
      .eq("available", true)

  const [totalResult, freshResult] = await Promise.all([demand(), demand().gte("updated_at", freshCutoff)])
  const error = totalResult.error ?? freshResult.error
  if (error) {
    return [{ severity: "warn", signal: "demand_query", message: `Could not count demand products: ${error.message}` }]
  }

  const total = totalResult.count ?? 0
  if (total < MIN_DEMAND_SAMPLE) return []

  const freshPct = ((freshResult.count ?? 0) / total) * 100
  const severity = gradeBelow(freshPct, DEMAND_FRESH_WARN, DEMAND_FRESH_CRITICAL)
  if (!severity) return []

  return [
    {
      severity,
      signal: "demand_freshness",
      message: `Only ${freshPct.toFixed(1)}% of ${total} favorited, viewed, or homepage products refreshed in the last ${DEMAND_FRESH_HOURS}h`,
    },
  ]
}

async function checkBlocking(supabase: SupabaseClient<Database>, now: Date, originId: number): Promise<HealthAlert[]> {
  const cutoff = new Date(now.getTime() - LOOKBACK_HOURS * HOUR_MS).toISOString()
  const { count } = await supabase
    .from("store_products")
    .select("id", { count: "exact", head: true })
    .eq("origin_id", originId)
    .eq("last_http_status", 403)
    .gte("scraped_at", cutoff)

  if (!count || count < HTTP_403_THRESHOLD) return []
  return [
    {
      severity: "critical",
      signal: `http_403_${originId}`,
      message: `${storeName(originId)}: ${count} products returned HTTP 403 in the last ${LOOKBACK_HOURS}h — possible anti-bot blocking`,
    },
  ]
}

async function describeLimitedOrigins(supabase: SupabaseClient<Database>, now: Date) {
  const blocked = await fetchBlockedLimitedOrigins(supabase, now)
  return LIMITED_ORIGINS.map(({ originId, reason }) => ({
    store: storeName(originId),
    note: blocked.includes(originId)
      ? `${reason}. Skipped: a 403 arrived in the last ${BLOCK_COOLDOWN_HOURS}h.`
      : `${reason}. Retrying favorited, viewed, and homepage products, at most ${LIMITED_ORIGIN_MAX_PER_RUN} per run.`,
  }))
}

/**
 * Grades scraping against what the budget can deliver: demand products daily,
 * everything else on budget-fitted intervals. Limited stores are described, not alerted.
 */
export async function evaluateScrapeHealth(supabase: SupabaseClient<Database>, now: Date): Promise<HealthReport> {
  const limited = await describeLimitedOrigins(supabase, now)
  const alerts: HealthAlert[] = [...(await checkSuccessRate(supabase, now))]

  let policy: RefreshPolicy | null = null
  try {
    const coverage = await resolveScrapeCoverage(supabase, now)
    policy = coverage.policy
    const perOrigin = await Promise.all(
      SCRAPING_ORIGINS.map(async (originId) => [
        ...(await checkOverdue(supabase, now, originId, coverage.policy.refreshHours)),
        ...(await checkBlocking(supabase, now, originId)),
      ]),
    )
    alerts.push(...perOrigin.flat(), ...(await checkDemandFreshness(supabase, now, coverage.demandIds)))
  } catch (error) {
    console.error("[ScrapeHealth] Coverage lookup failed:", error)
    alerts.push({
      severity: "warn",
      signal: "coverage_query",
      message: `Could not compute scrape coverage: ${error instanceof Error ? error.message : String(error)}`,
    })
  }

  return { severity: overallSeverity(alerts), alerts, limited, policy }
}
