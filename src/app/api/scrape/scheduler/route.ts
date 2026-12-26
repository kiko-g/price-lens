import type { SupabaseClient } from "@supabase/supabase-js"
import { NextRequest, NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase/server"
import type { Database } from "@/types/supabase"
import {
  qstash,
  getBaseUrl,
  ACTIVE_PRIORITIES,
  WORKER_BATCH_SIZE,
  MAX_BATCHES_PER_RUN,
  CRON_FREQUENCY_MINUTES,
} from "@/lib/qstash"
import { analyzeSchedulerCapacity } from "@/lib/business/priority"
import { getLaneQuotasPerRun } from "@/lib/business/scrape-budget"
import { fetchBlockedLimitedOrigins, resolveScrapeCoverage, type ScrapeCoverage } from "@/lib/business/scrape-coverage"
import { computeRefreshPolicy, LIMITED_ORIGINS, type RefreshPolicy } from "@/lib/business/scrape-policy"
import { relevanceFallbackReason } from "@/lib/business/refresh-schedule"
import { getRelevanceLastRun } from "@/lib/queries/relevance"
import { persistSchedulerRun } from "@/lib/business/scheduler-runs"
import {
  buildLaneFillStats,
  buildScheduleQueue,
  fetchHealingLaneProducts,
  fetchLongTailLaneProducts,
  fetchSlaLaneProducts,
  type LaneProduct,
  type MaintenancePlan,
} from "@/lib/business/scheduler-lanes"
import { toScrapeBatchProductPayload } from "@/lib/business/scheduler-product"

export const maxDuration = 300 // 5 minutes at most to find and queue products

/**
 * ADAPTIVE SCHEDULER — budgeted lane economy (ROADMAP §2)
 *
 * Triggered by Vercel cron every 30 minutes.
 *
 * Lane A (SLA): stale demand products daily, then category maintenance on budget-fitted intervals from
 *   relevance and price volatility (refresh-schedule.ts), or P5..P2 (scrape-policy.ts) while relevance is stale
 * Lane B (Healing, ~10%): favorites/views, failed scrapes, phantoms, graveyard
 * Lane C (Long tail, ~10%): P1 round-robin + discovery skeleton triage drip
 */
export async function GET(req: NextRequest) {
  console.log("[Scheduler] === CRON INVOKED ===")

  const startTime = Date.now()
  const searchParams = req.nextUrl.searchParams
  const isManualTest = searchParams.get("test") === "true"
  const dryRun = searchParams.get("dry") === "true"

  const authHeader = req.headers.get("authorization")
  console.log("[Scheduler] Config:", {
    isManualTest,
    dryRun,
    hasAuthHeader: !!authHeader,
    hasCronSecret: !!process.env.CRON_SECRET,
    hasQstashToken: !!process.env.QSTASH_TOKEN,
    nodeEnv: process.env.NODE_ENV,
  })

  if (process.env.CRON_SECRET && authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  try {
    const supabase = createAdminClient()
    const baseUrl = getBaseUrl()
    const batchWorkerUrl = `${baseUrl}/api/scrape/batch-worker`
    const now = new Date()
    const laneQuotas = getLaneQuotasPerRun(CRON_FREQUENCY_MINUTES)

    const coverage = await resolveCoverageOrFallback(supabase, now)
    const { policy, demandIds } = coverage
    console.log(
      `[Scheduler] Refresh policy: ${demandIds.length} demand products daily, maintenance stretched ×${policy.stretchFactor.toFixed(1)} (${JSON.stringify(policy.refreshHours)}h)`,
    )

    const maintenancePlan = await resolveMaintenancePlan(policy, now)

    const blockedOrigins = await fetchBlockedLimitedOrigins(supabase, now)
    const unblockedLimitedOrigins = LIMITED_ORIGINS.map((o) => o.originId).filter((id) => !blockedOrigins.includes(id))
    if (blockedOrigins.length > 0) {
      console.warn(`[Scheduler] Skipping limited origins after recent 403s: ${blockedOrigins.join(", ")}`)
    }

    const capacityAnalysis = analyzeSchedulerCapacity(
      coverage.countsByPriority,
      WORKER_BATCH_SIZE,
      MAX_BATCHES_PER_RUN,
      CRON_FREQUENCY_MINUTES,
    )

    console.log(
      `[Scheduler] Capacity: ${capacityAnalysis.status} (${capacityAnalysis.utilizationPercent}% utilization)`,
    )
    if (capacityAnalysis.status === "critical") {
      console.warn(`[Scheduler] CRITICAL: Deficit of ${capacityAnalysis.deficit} scrapes/day`)
    }

    console.log(
      `[Scheduler] Lane quotas/run: SLA=${laneQuotas.sla} healing=${laneQuotas.healing} long_tail=${laneQuotas.longTail} (budget ${laneQuotas.perRunBudget}/run)`,
    )

    const [slaResult, healingResult, longTailResult] = await Promise.all([
      fetchSlaLaneProducts(supabase, now, laneQuotas.sla, maintenancePlan, demandIds, unblockedLimitedOrigins),
      fetchHealingLaneProducts(supabase, now, laneQuotas.healing),
      fetchLongTailLaneProducts(supabase, laneQuotas.longTail),
    ])

    const laneFill = buildLaneFillStats(laneQuotas, slaResult, healingResult, longTailResult)
    console.log(
      `[Scheduler] Lane fill: SLA ${laneFill.sla.filled}/${laneFill.sla.requested} (backlog ${laneFill.sla.backlog ?? "?"}) | healing ${laneFill.healing.filled}/${laneFill.healing.requested} | long_tail ${laneFill.long_tail.filled}/${laneFill.long_tail.requested}`,
    )

    console.log(
      `[Scheduler] Demand products queued this run: ${slaResult.demandCount} (+${slaResult.limitedCount} from limited origins)`,
    )
    const refreshSource = slaResult.maintenanceSource
    const relevanceSchedule = slaResult.relevanceSchedule
    if (relevanceSchedule) {
      console.log(
        `[Scheduler] Maintenance by relevance: ${relevanceSchedule.tracked} tracked, ${relevanceSchedule.requiredDaily}/day unstretched, stretched ×${relevanceSchedule.stretch}`,
      )
    } else {
      console.log("[Scheduler] Maintenance by priority intervals")
    }

    const slaSorted = sortSlaByUrgency(slaResult.products, now, policy.refreshHours)
    const productsToSchedule = buildScheduleQueue(slaSorted, healingResult.products, longTailResult.products, {
      sla: laneQuotas.sla,
      healing: laneQuotas.healing,
      longTail: laneQuotas.longTail,
    })

    if (productsToSchedule.length === 0) {
      console.info("🛜 [Scheduler] No products to schedule across any lane")
      const duration = Date.now() - startTime
      const schedulerRunId = await persistSchedulerRun(supabase, {
        startedAt: now,
        durationMs: duration,
        scheduledTotal: 0,
        batchesSent: 0,
        dryRun,
        laneQuotas,
        laneFill,
      })
      return NextResponse.json({
        message: "No products to schedule",
        scheduled: 0,
        lanes: laneFill,
        refreshSource,
        relevanceSchedule,
        schedulerRunId,
        duration,
      })
    }

    const actualBacklogSize = slaResult.backlogSize ?? productsToSchedule.length
    const batchesNeeded = Math.ceil(productsToSchedule.length / WORKER_BATCH_SIZE)
    const dynamicMaxBatches = Math.min(MAX_BATCHES_PER_RUN, Math.max(5, batchesNeeded))
    const maxProductsToSend = Math.min(
      productsToSchedule.length,
      dynamicMaxBatches * WORKER_BATCH_SIZE,
      laneQuotas.perRunBudget,
    )
    const scheduledProducts = productsToSchedule.slice(0, maxProductsToSend)

    console.log(
      `[Scheduler] Backlog: ${actualBacklogSize} SLA overdue, scheduling ${scheduledProducts.length} products in up to ${dynamicMaxBatches} batches`,
    )

    const productsWithMeta = scheduledProducts.map((product) => {
      if (product.lane !== "sla") {
        return { ...product, urgencyScore: 0, hoursOverdue: 0 }
      }
      const thresholdHours = refreshHoursFor(product, policy.refreshHours)
      const updatedAt = product.updated_at ? new Date(product.updated_at) : new Date(0)
      const hoursAgo = (now.getTime() - updatedAt.getTime()) / (1000 * 60 * 60)
      return {
        ...product,
        urgencyScore: urgencyForProduct(product, now, policy.refreshHours),
        hoursOverdue: Math.max(0, hoursAgo - thresholdHours),
      }
    })

    const batches: (typeof productsWithMeta)[] = []
    for (let i = 0; i < productsWithMeta.length; i += WORKER_BATCH_SIZE) {
      batches.push(productsWithMeta.slice(i, i + WORKER_BATCH_SIZE))
    }

    const batchesToSend = batches.slice(0, dynamicMaxBatches)

    const byPriority = productsWithMeta.reduce(
      (acc, p) => {
        acc[p.priority ?? 0] = (acc[p.priority ?? 0] || 0) + 1
        return acc
      },
      {} as Record<number, number>,
    )

    const byLane = productsWithMeta.reduce(
      (acc, p) => {
        acc[p.lane] = (acc[p.lane] || 0) + 1
        return acc
      },
      {} as Record<string, number>,
    )

    console.log(
      `[Scheduler] Queuing ${productsWithMeta.length} products (lanes: ${JSON.stringify(byLane)}), ${batchesToSend.length} batches`,
    )

    const qstashMessages = batchesToSend.map((batch, index) => {
      const lane = batch[0]?.lane ?? "sla"
      return {
        url: batchWorkerUrl,
        body: {
          batchId: `${lane}-${now.toISOString()}-${index}`,
          lane,
          products: batch.map((p) => toScrapeBatchProductPayload(p)),
        },
        headers: {
          "Content-Type": "application/json",
        },
        retries: 2,
      }
    })

    let qstashSuccess = 0
    let qstashFailed = 0
    let qstashError: string | undefined

    if (dryRun) {
      console.info(`🛜 [Scheduler] Dry run - would send ${qstashMessages.length} batches to ${batchWorkerUrl}`)
      const duration = Date.now() - startTime
      const schedulerRunId = await persistSchedulerRun(supabase, {
        startedAt: now,
        durationMs: duration,
        scheduledTotal: productsWithMeta.length,
        batchesSent: batchesToSend.length,
        dryRun: true,
        laneQuotas,
        laneFill,
        byLane,
        byPriority,
      })
      return NextResponse.json({
        dryRun: true,
        message: `Would schedule ${productsWithMeta.length} products in ${batchesToSend.length} batches`,
        scheduled: 0,
        wouldSchedule: productsWithMeta.length,
        batches: batchesToSend.length,
        byPriority,
        byLane,
        lanes: laneFill,
        refreshSource,
        relevanceSchedule,
        schedulerRunId,
        batchWorkerUrl,
        hasQstashToken: !!process.env.QSTASH_TOKEN,
        nodeEnv: process.env.NODE_ENV,
        duration,
        sampleProducts: productsWithMeta.slice(0, 5).map((p) => ({
          id: p.id,
          name: p.name,
          priority: p.priority,
          lane: p.lane,
          urgencyScore: p.urgencyScore.toFixed(2),
          hoursOverdue: p.hoursOverdue.toFixed(1),
        })),
        config: {
          batchSize: WORKER_BATCH_SIZE,
          maxBatches: MAX_BATCHES_PER_RUN,
          cronFrequencyMinutes: CRON_FREQUENCY_MINUTES,
          activePriorities: ACTIVE_PRIORITIES,
          laneQuotas,
          refreshPolicy: policy,
          demandProducts: demandIds.length,
        },
        dynamicBatching: {
          backlogSize: actualBacklogSize,
          dynamicMaxBatches,
          batchesUsed: batchesToSend.length,
          reason:
            capacityAnalysis.status === "critical"
              ? "critical-capacity"
              : scheduledProducts.length <= WORKER_BATCH_SIZE * 5
                ? "small-backlog"
                : "scaled",
        },
        capacity: capacityAnalysis,
      })
    }

    const hasQstash = !!process.env.QSTASH_TOKEN
    console.log(`[Scheduler] QStash token present: ${hasQstash}, sending to: ${batchWorkerUrl}`)

    if (hasQstash) {
      try {
        console.log(`[Scheduler] Sending ${qstashMessages.length} batches to QStash...`)
        await qstash.batchJSON(qstashMessages)
        qstashSuccess = qstashMessages.length
        console.log(`[Scheduler] QStash SUCCESS: Sent ${qstashMessages.length} batches`)
      } catch (err) {
        console.error("[Scheduler] QStash ERROR:", err)
        qstashFailed = qstashMessages.length
        qstashError = err instanceof Error ? err.message : "Unknown QStash error"
      }
    } else {
      console.log("[Scheduler] No QSTASH_TOKEN - cannot send batches")
      qstashError = "QSTASH_TOKEN not configured"
    }

    const totalScheduled = batchesToSend.reduce((sum, batch) => sum + batch.length, 0)
    const duration = Date.now() - startTime

    const schedulerRunId = await persistSchedulerRun(supabase, {
      startedAt: now,
      durationMs: duration,
      scheduledTotal: totalScheduled,
      batchesSent: batchesToSend.length,
      dryRun: false,
      laneQuotas,
      laneFill,
      byLane,
      byPriority,
      qstashError,
    })

    console.log(`[Scheduler] COMPLETE: Scheduled ${totalScheduled} products in ${duration}ms`)

    return NextResponse.json({
      message: `Scheduled ${totalScheduled} products in ${batchesToSend.length} batches`,
      scheduled: totalScheduled,
      batches: batchesToSend.length,
      byPriority,
      byLane,
      lanes: laneFill,
      refreshSource,
      relevanceSchedule,
      schedulerRunId,
      qstash: {
        success: qstashSuccess,
        failed: qstashFailed,
        error: qstashError,
        hasToken: !!process.env.QSTASH_TOKEN,
      },
      batchWorkerUrl,
      duration,
      config: {
        batchSize: WORKER_BATCH_SIZE,
        maxBatches: MAX_BATCHES_PER_RUN,
        cronFrequencyMinutes: CRON_FREQUENCY_MINUTES,
        activePriorities: ACTIVE_PRIORITIES,
        laneQuotas,
        refreshPolicy: policy,
        demandProducts: demandIds.length,
      },
      dynamicBatching: {
        backlogSize: actualBacklogSize,
        dynamicMaxBatches,
        batchesUsed: batchesToSend.length,
        reason:
          capacityAnalysis.status === "critical"
            ? "critical-capacity"
            : scheduledProducts.length <= WORKER_BATCH_SIZE * 5
              ? "small-backlog"
              : "scaled",
      },
      capacity: capacityAnalysis,
    })
  } catch (error) {
    console.error("Scheduler error:", error)
    return NextResponse.json(
      { error: "Scheduler failed", details: error instanceof Error ? error.message : "Unknown" },
      { status: 500 },
    )
  }
}

async function resolveCoverageOrFallback(supabase: SupabaseClient<Database>, now: Date): Promise<ScrapeCoverage> {
  try {
    return await resolveScrapeCoverage(supabase, now)
  } catch (error) {
    console.error("[Scheduler] Coverage lookup failed, using unstretched intervals:", error)
    return { policy: computeRefreshPolicy({}, 0), countsByPriority: {}, demandIds: [] }
  }
}

function sortSlaByUrgency(products: LaneProduct[], now: Date, refreshHours: Record<number, number>): LaneProduct[] {
  return [...products].sort((a, b) => {
    const scoreA = urgencyForProduct(a, now, refreshHours)
    const scoreB = urgencyForProduct(b, now, refreshHours)
    return scoreB - scoreA
  })
}

async function resolveMaintenancePlan(policy: RefreshPolicy, now: Date): Promise<MaintenancePlan> {
  const priorityPlan: MaintenancePlan = { source: "priority", refreshHours: policy.refreshHours }
  try {
    const reason = relevanceFallbackReason(await getRelevanceLastRun(), now)
    if (reason) {
      console.warn(`[Scheduler] Using priority intervals: ${reason}`)
      return priorityPlan
    }
  } catch (error) {
    console.error("[Scheduler] relevance_last_run lookup failed, using priority intervals:", error)
    return priorityPlan
  }
  return { source: "relevance", dailyCapacity: policy.maintenanceCapacity, fallbackRefreshHours: policy.refreshHours }
}

function refreshHoursFor(product: LaneProduct, refreshHours: Record<number, number>): number {
  return product.refreshHours ?? refreshHours[product.priority ?? 0] ?? 24
}

function urgencyForProduct(product: LaneProduct, now: Date, refreshHours: Record<number, number>): number {
  const thresholdHours = refreshHoursFor(product, refreshHours)
  const updatedAt = product.updated_at ? new Date(product.updated_at) : new Date(0)
  const hoursAgo = (now.getTime() - updatedAt.getTime()) / (1000 * 60 * 60)
  const baseUrgency = hoursAgo / thresholdHours
  // Relevance intervals already include volatility.
  if (product.refreshHours !== undefined) return baseUrgency
  const cv = product.price_stats_cv_ln_90d
  const volatilityBoost = typeof cv === "number" && Number.isFinite(cv) && cv > 1e-9 ? Math.min(0.35, cv / 0.12) : 0
  return baseUrgency * (1 + volatilityBoost)
}
