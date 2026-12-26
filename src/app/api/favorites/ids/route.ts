import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"

const PAGE_SIZE = 900

/** IDs of every product the current user (anonymous or not) has favourited. */
export async function GET() {
  const supabase = createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const ids: number[] = []
  let lastId = 0
  while (true) {
    const { data, error } = await supabase
      .from("user_favorites")
      .select("id, store_product_id")
      .eq("user_id", user.id)
      .gt("id", lastId)
      .order("id")
      .limit(PAGE_SIZE)

    if (error) {
      console.error("[api/favorites/ids] Failed to list favourites:", error)
      return NextResponse.json({ error: "Could not load favourites" }, { status: 500 })
    }
    ids.push(...data.map((row) => row.store_product_id))
    if (data.length < PAGE_SIZE) break
    lastId = data[data.length - 1]!.id
  }

  return NextResponse.json({ ids })
}
