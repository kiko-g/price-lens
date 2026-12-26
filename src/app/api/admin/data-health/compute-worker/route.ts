import { NextRequest, NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase/server"
import { computeStoreProductRelevance } from "@/lib/queries/relevance"
import { applyBarcodeSuccessors } from "@/lib/queries/successors"

export const maxDuration = 300

type StepResult = { ok: true; [key: string]: unknown } | { ok: false; error: string }

async function computeSnapshot(triggeredBy: string): Promise<StepResult> {
  const supabase = createAdminClient()
  const { data, error } = await supabase.rpc("compute_data_health_snapshot", { p_triggered_by: triggeredBy })
  if (error) return { ok: false, error: error.message }
  const result = data as Record<string, unknown>
  return { ok: true, snapshot_id: result.snapshot_id, duration_ms: result.duration_ms }
}

async function computeRelevance(): Promise<StepResult> {
  try {
    const run = await computeStoreProductRelevance()
    return { ok: true, scored: run.scored, changed: run.changed, removed: run.removed, duration_ms: run.duration_ms }
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "Unknown error" }
  }
}

async function applySuccessors(): Promise<StepResult> {
  try {
    const run = await applyBarcodeSuccessors()
    return { ok: true, upserted: run.upserted, removed: run.removed, total: run.total }
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "Unknown error" }
  }
}

/**
 * GET  /api/admin/data-health/compute-worker — Vercel cron target (daily)
 * POST /api/admin/data-health/compute-worker — QStash / manual target
 *
 * Computes the data-health snapshot, the nightly product relevance scores, and same-barcode
 * successor links. The steps are independent: one failing does not skip the others, but any
 * failing returns 500.
 */
async function handler(req: NextRequest) {
  const triggeredBy = req.method === "GET" ? "cron" : "manual"
  const authHeader = req.headers.get("authorization")
  if (process.env.CRON_SECRET && authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  try {
    console.log(`[data-health/compute-worker] Starting (${triggeredBy})…`)

    const snapshot = await computeSnapshot(triggeredBy)
    if (snapshot.ok) {
      console.log(
        `[data-health/compute-worker] Snapshot #${snapshot.snapshot_id} computed in ${snapshot.duration_ms}ms`,
      )
    } else {
      console.error("[data-health/compute-worker] Snapshot RPC error:", snapshot.error)
    }

    const relevance = await computeRelevance()
    if (relevance.ok) {
      console.log(
        `[data-health/compute-worker] Relevance: ${relevance.scored} scored, ${relevance.changed} changed, ${relevance.removed} removed in ${relevance.duration_ms}ms`,
      )
    } else {
      console.error("[data-health/compute-worker] Relevance error:", relevance.error)
    }

    const successors = await applySuccessors()
    if (successors.ok) {
      console.log(
        `[data-health/compute-worker] Successors: ${successors.upserted} linked, ${successors.removed} removed, ${successors.total} total`,
      )
    } else {
      console.error("[data-health/compute-worker] Successors error:", successors.error)
    }

    const ok = snapshot.ok && relevance.ok && successors.ok
    return NextResponse.json({ ok, snapshot, relevance, successors }, { status: ok ? 200 : 500 })
  } catch (error) {
    console.error("[data-health/compute-worker] Unhandled error:", error)
    return NextResponse.json({ error: error instanceof Error ? error.message : "Unknown error" }, { status: 500 })
  }
}

export const GET = handler
export const POST = handler
