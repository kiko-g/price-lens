import { NextRequest, NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"

/** Restoring a device copy, never an import tool; larger payloads are not legitimate. */
const MAX_IDS = 500

/**
 * Adds several favourites at once for the current user. Used to restore favourites kept
 * on the device after a lost session, and to merge them into a Google account on sign-in.
 */
export async function POST(req: NextRequest) {
  let body: { store_product_ids?: unknown }
  try {
    body = await req.json()
  } catch (error) {
    console.error("[api/favorites/bulk] Invalid JSON body:", error)
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 })
  }

  const raw = body.store_product_ids
  if (!Array.isArray(raw) || raw.length > MAX_IDS) {
    return NextResponse.json({ error: `store_product_ids must be an array of at most ${MAX_IDS}` }, { status: 400 })
  }
  const requested = [...new Set(raw.filter((id): id is number => Number.isInteger(id) && id > 0))]
  if (requested.length === 0) {
    return NextResponse.json({ added: 0 })
  }

  const supabase = createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  // Products deleted since they were favourited would fail the whole insert on the foreign key.
  const { data: existing, error: lookupError } = await supabase.from("store_products").select("id").in("id", requested)
  if (lookupError) {
    console.error("[api/favorites/bulk] Product lookup failed:", lookupError)
    return NextResponse.json({ error: "Could not restore favourites" }, { status: 500 })
  }
  const rows = existing.map(({ id }) => ({ user_id: user.id, store_product_id: id }))
  if (rows.length === 0) {
    return NextResponse.json({ added: 0 })
  }

  const { error: insertError } = await supabase
    .from("user_favorites")
    .upsert(rows, { onConflict: "user_id,store_product_id", ignoreDuplicates: true })
  if (insertError) {
    console.error("[api/favorites/bulk] Insert failed:", insertError)
    return NextResponse.json({ error: "Could not restore favourites" }, { status: 500 })
  }

  return NextResponse.json({ added: rows.length })
}
