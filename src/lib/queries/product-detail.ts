import "server-only"
import { unstable_cache } from "next/cache"

import { createPublicClient } from "@/lib/supabase/public"
import { createClient } from "@/lib/supabase/server"
import { resolveUser } from "@/lib/supabase/tools"
import { storeProductQueries } from "./products"

function readPublicProduct(id: string) {
  return unstable_cache(
    async () => {
      const { data, error } = await storeProductQueries.getById(id, null, createPublicClient())
      if (error && error.code !== "PGRST116") throw new Error(error.message)
      return data
    },
    ["public-product-detail-v1", id],
    { revalidate: 60, tags: ["product-detail", `product-detail-${id}`] },
  )()
}

export async function getProductDetail(id: string) {
  const supabase = createClient()
  const favorite = resolveUser(supabase).then(async (user) => {
    if (!user) return undefined
    const { data } = await supabase
      .from("user_favorites")
      .select("id")
      .eq("user_id", user.id)
      .eq("store_product_id", id)
      .maybeSingle()
    return Boolean(data)
  })
  const [product, isFavorited] = await Promise.all([readPublicProduct(id), favorite])
  return product && isFavorited !== undefined ? { ...product, is_favorited: isFavorited } : product
}
