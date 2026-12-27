import { NextRequest, NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase/server"

export const maxDuration = 60

const INACTIVE_DAYS = 30
const MAX_DELETES_PER_RUN = 500

/**
 * GET  /api/admin/anonymous-users/cleanup-worker — Vercel cron (daily)
 * POST /api/admin/anonymous-users/cleanup-worker — manual trigger (admins; the middleware blocks reviewers)
 *
 * Deletes anonymous users with no favourites and no session activity in the last 30 days.
 */
async function handler(req: NextRequest) {
  // GET deletes data, so it must come from the cron even though the middleware lets admins through.
  if (req.method === "GET") {
    const authHeader = req.headers.get("authorization")
    if (!process.env.CRON_SECRET || authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }
  }

  try {
    const start = performance.now()
    const { data, error } = await createAdminClient().rpc("delete_stale_anonymous_users", {
      p_inactive_days: INACTIVE_DAYS,
      p_limit: MAX_DELETES_PER_RUN,
    })
    const elapsed = Math.round(performance.now() - start)

    if (error) {
      console.error(`[anonymous-users/cleanup-worker] RPC error after ${elapsed}ms:`, error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    console.log(`[anonymous-users/cleanup-worker] Deleted ${data} anonymous users in ${elapsed}ms`)
    return NextResponse.json({ ok: true, deleted: data, elapsed_ms: elapsed })
  } catch (error) {
    console.error("[anonymous-users/cleanup-worker] Unhandled error:", error)
    return NextResponse.json({ error: error instanceof Error ? error.message : "Unknown error" }, { status: 500 })
  }
}

export const GET = handler
export const POST = handler
