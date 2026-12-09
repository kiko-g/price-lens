import { NextRequest, NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"

/**
 * Fire-and-forget product view tracking.
 * Called from the product detail page client-side.
 */
export async function POST(req: NextRequest) {
  let body: { store_product_id?: unknown }
  try {
    body = await req.json()
  } catch (error) {
    console.error("[api/views] Invalid JSON body:", error)
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 })
  }

  const storeProductId = body.store_product_id
  if (!storeProductId) {
    return NextResponse.json({ error: "store_product_id required" }, { status: 400 })
  }

  try {
    const supabase = createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    const { error: viewError } = await supabase.from("product_views").insert({
      store_product_id: storeProductId,
      user_id: user?.id || null,
    })
    if (viewError) {
      console.error("[api/views] Failed to record view:", viewError)
      return NextResponse.json({ error: "Could not record view" }, { status: 500 })
    }

    if (user) {
      const { error: activityError } = await supabase.from("user_activity_log").upsert(
        {
          user_id: user.id,
          activity_type: "daily_visit",
          activity_date: new Date().toISOString().split("T")[0],
        },
        { onConflict: "user_id,activity_type,activity_date" },
      )
      if (activityError) {
        console.error("[api/views] Failed to log daily visit:", activityError)
      }
    }

    return NextResponse.json({ ok: true })
  } catch (error) {
    console.error("[api/views] Unexpected failure:", error)
    return NextResponse.json({ error: "Could not record view" }, { status: 500 })
  }
}
