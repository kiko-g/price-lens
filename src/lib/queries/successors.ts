import "server-only"
import { unstable_cache } from "next/cache"

import { createPublicClient } from "@/lib/supabase/public"
import { createAdminClient } from "@/lib/supabase/server"

export type SuccessorRun = { upserted: number; removed: number; total: number }

/** Links each delisted listing to its only available same-store, same-barcode listing. */
export async function applyBarcodeSuccessors(): Promise<SuccessorRun> {
  const supabase = createAdminClient()
  const { data, error } = await supabase.rpc("apply_barcode_successors")
  if (error) throw new Error(`apply_barcode_successors failed: ${error.message}`)
  return data as unknown as SuccessorRun
}

/** Links change at most nightly, so lookups are shared for an hour. */
export function getStoreProductSuccessor(storeProductId: number): Promise<number | null> {
  return unstable_cache(
    async () => {
      const { data, error } = await createPublicClient().rpc("get_store_product_successor", {
        p_store_product_id: storeProductId,
      })
      if (error) throw new Error(`get_store_product_successor failed: ${error.message}`)
      return data ?? null
    },
    ["store-product-successor-v1", String(storeProductId)],
    { revalidate: 3600, tags: ["product-successors"] },
  )()
}
