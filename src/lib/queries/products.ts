import type { GetAllQuery } from "./types"
import { createClient } from "@/lib/supabase/server"
import { fetchAll } from "@/lib/supabase/fetch-all"
import type { PrioritySource, StoreProduct } from "@/types"
import { now } from "@/lib/utils"

export const storeProductQueries = {
  async getByUrl(url: string) {
    const supabase = createClient()
    const { data, error } = await supabase.from("store_products").select("*").eq("url", url).maybeSingle()
    return { data, error }
  },

  async getAll({
    page = 1,
    limit = 36,
    query = "",
    searchType = "any",
    nonNulls = true,
    sort = "a-z",
    tracked = false,
    priority,
    categories = [],
    category = null,
    category2 = null,
    category3 = null,
    origin,
    userId = null,
    orderByPriority = false,
    options = {
      onlyDiscounted: false,
    },
  }: GetAllQuery) {
    const supabase = createClient()
    const offset = (page - 1) * limit

    let dbQuery = supabase
      .from("store_products")
      .select(
        "id, origin_id, url, name, brand, barcode, pack, price, price_recommended, price_per_major_unit, major_unit, discount, image, category, category_2, category_3, priority, priority_source, available, created_at, updated_at",
        { count: "exact" },
      )

    // Priority filter: comma-separated values, "none" for null priorities
    if (priority) {
      const values = priority.split(",").map((v) => v.trim())
      const hasNone = values.includes("none")
      const numericValues = values
        .filter((v) => v !== "none")
        .map((v) => parseInt(v, 10))
        .filter((v) => !isNaN(v))

      if (hasNone && numericValues.length > 0) {
        // Mixed: null OR specific numbers
        const orConditions = [`priority.is.null`, `priority.in.(${numericValues.join(",")})`]
        dbQuery = dbQuery.or(orConditions.join(","))
      } else if (hasNone) {
        // Only null priorities
        dbQuery = dbQuery.is("priority", null)
      } else if (numericValues.length > 0) {
        // Only numeric priorities
        dbQuery = dbQuery.in("priority", numericValues)
      }
    } else if (tracked) {
      // Default tracked filter when no specific priority is set
      dbQuery = dbQuery.in("priority", [1, 2, 3, 4, 5])
    }

    if (sort && sort === "only-nulls") {
      dbQuery = dbQuery.is("name", null)
      dbQuery = dbQuery.order("url", { ascending: true })
      const result = await dbQuery.range(offset, offset + limit - 1)

      // Even for null products, we can show favorite status
      if (userId && result.data) {
        const storeProductIds = result.data.map((sp) => sp.id).filter(Boolean)

        if (storeProductIds.length > 0) {
          const { data: favorites } = await supabase
            .from("user_favorites")
            .select("store_product_id")
            .eq("user_id", userId)
            .in("store_product_id", storeProductIds)

          const favoriteIds = new Set(favorites?.map((f) => f.store_product_id) || [])

          result.data = result.data.map((sp) => ({
            ...sp,
            is_favorited: favoriteIds.has(sp.id),
          }))
        }
      }

      return result
    }

    // Origin filter: comma-separated values like "1,2,3"
    if (origin) {
      const originValues = origin
        .split(",")
        .map((v) => parseInt(v.trim(), 10))
        .filter((v) => !isNaN(v))
      if (originValues.length === 1) {
        dbQuery = dbQuery.eq("origin_id", originValues[0])
      } else if (originValues.length > 1) {
        dbQuery = dbQuery.in("origin_id", originValues)
      }
    }

    if (nonNulls) dbQuery = dbQuery.not("name", "eq", "").not("name", "is", null)

    if (query) {
      const sanitizedQuery = query.replace(/[^a-zA-Z0-9\sÀ-ÖØ-öø-ÿ]/g, "").trim()
      if (searchType === "url") dbQuery = dbQuery.ilike(searchType, `%${sanitizedQuery}%`)
      else if (searchType === "any") {
        // joint search within brand, url, name and category
        const pattern = `%${sanitizedQuery}%` // wrap in wildcards once
        const queries = [
          `brand.ilike.${pattern.replace(/ /g, "%")}`,
          `url.ilike.${pattern.replace(/ /g, "%")}`,
          `name.ilike.${pattern.replace(/ /g, "%")}`,
          `category.ilike.${pattern.replace(/ /g, "%")}`,
        ]
        dbQuery = dbQuery.or(queries.join(","))
      } else {
        // The issue is that textSearch requires a specific format for multi-word queries
        // For PostgreSQL's ts_query, words need to be connected with operators like & (AND) or | (OR)
        // Simply passing a space-separated string doesn't work correctly
        const formattedQuery = sanitizedQuery.split(/\s+/).filter(Boolean).join(" & ")
        if (formattedQuery) dbQuery = dbQuery.textSearch(searchType, formattedQuery)
      }
    }

    // Handle individual category parameters (takes precedence over categories array)
    if (category && category2 && category3) {
      dbQuery = dbQuery.eq("category", category).eq("category_2", category2).eq("category_3", category3)
    } else if (categories && categories.length !== 0) {
      dbQuery = dbQuery.in("category", categories) // FIXME: using main category, consider more
    }

    if (options.onlyDiscounted) dbQuery = dbQuery.gt("discount", 0)

    if (orderByPriority) dbQuery = dbQuery.order("priority", { ascending: false })

    if (sort) {
      switch (sort) {
        case "a-z":
          dbQuery = dbQuery.order("name", { ascending: true })
          break
        case "z-a":
          dbQuery = dbQuery.order("name", { ascending: false })
          break
        case "price-low-high":
          dbQuery = dbQuery.order("price", { ascending: true })
          break
        case "price-high-low":
          dbQuery = dbQuery.order("price", { ascending: false })
          break
      }
    }

    const result = await dbQuery.range(offset, offset + limit - 1)

    // If user is provided, augment with favorite status
    if (userId && result.data) {
      const storeProductIds = result.data.map((sp) => sp.id).filter(Boolean)

      if (storeProductIds.length > 0) {
        const { data: favorites } = await supabase
          .from("user_favorites")
          .select("store_product_id")
          .eq("user_id", userId)
          .in("store_product_id", storeProductIds)

        const favoriteIds = new Set(favorites?.map((f) => f.store_product_id) || [])

        result.data = result.data.map((sp) => ({
          ...sp,
          is_favorited: favoriteIds.has(sp.id),
        }))
      }
    }

    return result
  },

  async getAllNulls({ page = 1, limit = 20 }: { page?: number; limit?: number }) {
    const supabase = createClient()
    const offset = (page - 1) * limit
    return supabase
      .from("store_products")
      .select("*", { count: "exact" })
      .is("name", null)
      .range(offset, offset + limit - 1)
  },

  async getInvalid() {
    const supabase = createClient()
    return fetchAll(() =>
      supabase.from("store_products").select("*").not("url", "is", null).not("created_at", "is", null).is("name", null),
    )
  },

  async getUncharted() {
    const supabase = createClient()
    return fetchAll(() => supabase.from("store_products").select("*").is("created_at", null))
  },

  async getById(id: string, userId?: string | null) {
    const supabase = createClient()
    // View `store_products_with_canonical` uses `sp.*` expanded at CREATE VIEW time — it does not pick up new
    // store_products columns until the view is recreated. Keep canonical fields on the view select and merge
    // listing-quality columns from the base table so product pages work before/without a view refresh migration.
    const canonicalSelect =
      "id, origin_id, url, name, brand, barcode, pack, price, price_recommended, price_per_major_unit, major_unit, discount, image, category, category_2, category_3, priority, priority_source, priority_updated_at, available, created_at, updated_at, canonical_category_id, canonical_category_name, canonical_level, canonical_parent_id, canonical_category_name_2, canonical_parent_id_2, canonical_category_name_3"
    const statsSelect =
      "price_change_pct, last_price_change_at, price_stats_obs_90d, price_stats_cv_ln_90d, price_stats_updated_at, price_drop_smart_score"

    const [canonicalRes, statsRes] = await Promise.all([
      supabase.from("store_products_with_canonical").select(canonicalSelect).eq("id", id).single(),
      supabase.from("store_products").select(statsSelect).eq("id", id).maybeSingle(),
    ])

    const { data, error } = canonicalRes
    if (error || !data) {
      return { data: null, error }
    }

    let merged: StoreProduct = { ...data }
    if (statsRes.error) {
      console.error("[storeProductQueries.getById] store_products stats select failed:", statsRes.error)
    } else if (statsRes.data) {
      merged = { ...merged, ...statsRes.data }
    }

    // If user is provided and product exists, check if it's favorited
    if (userId) {
      const { data: favorite } = await supabase
        .from("user_favorites")
        .select("id")
        .eq("user_id", userId)
        .eq("store_product_id", merged.id)
        .single()

      return {
        data: {
          ...merged,
          is_favorited: !!favorite,
        },
        error: null,
      }
    }

    return { data: merged, error: null }
  },

  async getByBarcode(barcode: string, userId?: string | null) {
    const supabase = createClient()
    const { data, error } = await supabase.from("store_products").select("*").eq("barcode", barcode).maybeSingle()

    // If user is provided and product exists, check if it's favorited
    if (userId && data && !error) {
      const { data: favorite } = await supabase
        .from("user_favorites")
        .select("id")
        .eq("user_id", userId)
        .eq("store_product_id", data.id)
        .single()

      return {
        data: {
          ...data,
          is_favorited: !!favorite,
        },
        error,
      }
    }

    return { data, error }
  },

  async getAllByBarcode(barcode: string, userId?: string | null) {
    const supabase = createClient()
    const { data, error } = await supabase
      .from("store_products")
      .select("*")
      .eq("barcode", barcode)
      .order("price", { ascending: true, nullsFirst: false })

    if (!data || error) {
      return { data: null, error }
    }

    // Augment with favorite status if user is provided
    if (userId && data.length > 0) {
      const productIds = data.map((p) => p.id).filter(Boolean)
      const { data: favorites } = await supabase
        .from("user_favorites")
        .select("store_product_id")
        .eq("user_id", userId)
        .in("store_product_id", productIds)

      const favoriteIds = new Set(favorites?.map((f) => f.store_product_id) ?? [])

      return {
        data: data.map((p) => ({
          ...p,
          is_favorited: favoriteIds.has(p.id),
        })),
        error: null,
      }
    }

    return { data, error }
  },

  async getAllByBarcodeOrCanonical(barcode: string, userId?: string | null) {
    const supabase = createClient()

    // Step 1: exact barcode match
    const { data: barcodeMatches, error } = await supabase
      .from("store_products")
      .select("*")
      .eq("barcode", barcode)
      .order("price", { ascending: true, nullsFirst: false })

    if (error) return { data: null, error }

    // Step 2: broaden via canonical_product_id if available
    const canonicalId = barcodeMatches?.find((p) => p.canonical_product_id)?.canonical_product_id
    const allProducts = barcodeMatches ?? []

    if (canonicalId) {
      const { data: canonicalMatches } = await supabase
        .from("store_products")
        .select("*")
        .eq("canonical_product_id", canonicalId)
        .order("price", { ascending: true, nullsFirst: false })

      if (canonicalMatches && canonicalMatches.length > 0) {
        const seenIds = new Set(allProducts.map((p) => p.id))
        for (const p of canonicalMatches) {
          if (!seenIds.has(p.id)) {
            allProducts.push(p)
            seenIds.add(p.id)
          }
        }
      }
    }

    if (allProducts.length === 0) return { data: null, error: null }

    // Augment with favorite status
    if (userId && allProducts.length > 0) {
      const productIds = allProducts.map((p) => p.id).filter(Boolean)
      const { data: favorites } = await supabase
        .from("user_favorites")
        .select("store_product_id")
        .eq("user_id", userId)
        .in("store_product_id", productIds)

      const favoriteIds = new Set(favorites?.map((f) => f.store_product_id) ?? [])
      return {
        data: allProducts.map((p) => ({ ...p, is_favorited: favoriteIds.has(p.id) })),
        error: null,
      }
    }

    return { data: allProducts, error: null }
  },

  async getAllByCanonicalId(canonicalId: number, userId?: string | null) {
    const supabase = createClient()

    const { data, error } = await supabase
      .from("store_products")
      .select("*")
      .eq("canonical_product_id", canonicalId)
      .order("price", { ascending: true, nullsFirst: false })

    if (error || !data || data.length === 0) return { data: null, error }

    if (userId) {
      const productIds = data.map((p) => p.id).filter(Boolean)
      const { data: favorites } = await supabase
        .from("user_favorites")
        .select("store_product_id")
        .eq("user_id", userId)
        .in("store_product_id", productIds)

      const favoriteIds = new Set(favorites?.map((f) => f.store_product_id) ?? [])
      return {
        data: data.map((p) => ({ ...p, is_favorited: favoriteIds.has(p.id) })),
        error: null,
      }
    }

    return { data, error: null }
  },

  async getByBrand(brand: string, limit = 8) {
    const supabase = createClient()
    const { data, error } = await supabase
      .from("store_products")
      .select("*")
      .ilike("brand", `%${brand}%`)
      .eq("available", true)
      .not("image", "is", null)
      .order("priority", { ascending: false, nullsFirst: true })
      .limit(limit)

    return { data: data ?? [], error }
  },

  async getByIds(ids: string[]) {
    const supabase = createClient()
    return fetchAll(() => supabase.from("store_products").select("*").in("id", ids))
  },

  async getByUrlSubstrs(substrs: string[]) {
    const supabase = createClient()
    return supabase
      .from("store_products")
      .select("*")
      .ilike("url", `%${substrs.join("%")}%`)
  },

  async upsert(sp: StoreProduct) {
    const supabase = createClient()
    return supabase.from("store_products").upsert(sp, {
      onConflict: "url",
      ignoreDuplicates: false,
    })
  },

  /**
   * Records a scrape attempt for a URL (typically after a non-404 error like 500)
   * - For existing records: only updates scraped_at and last_http_status
   * - For new records: creates with url, created_at, scraped_at, and last_http_status
   * Note: Does NOT update updated_at - we want that to reflect last successful scrape
   */
  async upsertBlank({ url, lastHttpStatus }: { url: string; lastHttpStatus?: number | null }) {
    const supabase = createClient()
    const timestamp = now()
    const updatePayload: Record<string, unknown> = { scraped_at: timestamp }
    if (lastHttpStatus != null) updatePayload.last_http_status = lastHttpStatus

    // First try to update scraped_at on existing record
    const { data: existingProduct } = await supabase
      .from("store_products")
      .update(updatePayload)
      .eq("url", url)
      .select("id")
      .maybeSingle()

    // If record exists, we're done (only updated scraped_at, last_http_status)
    if (existingProduct) {
      return { data: existingProduct, error: null }
    }

    // Record doesn't exist - create a new blank one
    const insertPayload: Record<string, unknown> = {
      url,
      created_at: timestamp,
      scraped_at: timestamp,
    }
    if (lastHttpStatus != null) insertPayload.last_http_status = lastHttpStatus
    return supabase.from("store_products").insert(insertPayload)
  },

  /**
   * Marks a product as unavailable (typically after receiving a 404)
   * Sets available = false, scraped_at = now, and last_http_status; returns the product ID for further processing
   * Note: Does NOT update updated_at - we want that to reflect last successful scrape
   * Note: Caller should close the price point separately using priceQueries.closeLatestPricePoint
   */
  async markUnavailable({ url, lastHttpStatus }: { url: string; lastHttpStatus?: number | null }) {
    const supabase = createClient()

    // First, get the product to find its ID
    const { data: existingProduct } = await supabase.from("store_products").select("id").eq("url", url).maybeSingle()

    const upsertPayload: Record<string, unknown> = {
      url,
      available: false,
      scraped_at: now(), // Track when we last attempted to scrape (404 case)
    }
    if (lastHttpStatus != null) upsertPayload.last_http_status = lastHttpStatus

    // Mark as unavailable and update scraped_at
    await supabase.from("store_products").upsert(upsertPayload, {
      onConflict: "url",
      ignoreDuplicates: false,
    })

    // Return the product ID so caller can close the price point
    return { productId: existingProduct?.id ?? null }
  },

  async updatePriority(
    id: number,
    priority: number | null,
    options?: {
      updateTimestamp?: boolean
      source?: PrioritySource
    },
  ) {
    const supabase = createClient()

    if (priority !== null && (priority < 0 || priority > 5 || !Number.isInteger(priority))) {
      return {
        data: null,
        error: {
          message: "Priority must be null or an integer between 0 and 5",
          status: 400,
        },
      }
    }

    const updateData: Record<string, any> = { priority }

    // If updateTimestamp is true, also update priority_updated_at
    if (options?.updateTimestamp) {
      updateData.priority_updated_at = new Date().toISOString()
    }

    // Track source of priority change (defaults to 'manual' for backwards compatibility)
    if (options?.source) {
      updateData.priority_source = options.source
    } else {
      // If no source specified, assume manual (UI changes, etc.)
      updateData.priority_source = "manual"
    }

    const { data, error } = await supabase.from("store_products").update(updateData).eq("id", id).select().single()

    if (error) {
      console.error("Error updating priority:", error)
      return {
        data: null,
        error: error,
      }
    }

    return {
      data: data,
      error: null,
    }
  },

  async updatePriorityTimestamp(id: number, source: PrioritySource = "ai") {
    const supabase = createClient()
    const { error } = await supabase
      .from("store_products")
      .update({
        priority_updated_at: new Date().toISOString(),
        priority_source: source,
      })
      .eq("id", id)

    return { error }
  },

  async createOrUpdateProduct(
    sp: StoreProduct,
    prefetchedExisting?:
      | {
          created_at: string | null
          updated_at: string | null
          barcode: string | null
          brand: string | null
          image: string | null
          pack: string | null
          category: string | null
          category_2: string | null
          category_3: string | null
        }
      | undefined,
  ) {
    const supabase = createClient()

    // Use pre-fetched data when available (from scheduler payload) to skip a SELECT.
    // Falls back to a DB read when called without pre-fetched data (e.g., manual scrape).
    const existingProduct =
      prefetchedExisting ??
      (
        await supabase
          .from("store_products")
          .select("created_at, updated_at, barcode, brand, image, pack, category, category_2, category_3")
          .eq("url", sp.url)
          .single()
      ).data

    // CONSERVATIVE UPSERT: preserve existing values when the new scrape returns null.
    // updated_at should ONLY be set by touchUpdatedAt() when a valid price is recorded.
    // Priority fields are NEVER set here — governance/triage owns those.
    const productToUpsert = {
      ...sp,
      created_at: sp.created_at || existingProduct?.created_at || new Date().toISOString(),
      scraped_at: now(),
      barcode: sp.barcode || existingProduct?.barcode || null,
      brand: sp.brand || existingProduct?.brand || null,
      image: sp.image || existingProduct?.image || null,
      pack: sp.pack || existingProduct?.pack || null,
      category: sp.category || existingProduct?.category || null,
      category_2: sp.category_2 || existingProduct?.category_2 || null,
      category_3: sp.category_3 || existingProduct?.category_3 || null,
    }

    // Scraping must not overwrite governance-managed fields
    delete (productToUpsert as Record<string, unknown>).updated_at
    delete (productToUpsert as Record<string, unknown>).priority
    delete (productToUpsert as Record<string, unknown>).priority_source
    delete (productToUpsert as Record<string, unknown>).priority_updated_at

    const { data, error } = await supabase
      .from("store_products")
      .upsert(productToUpsert, {
        onConflict: "url",
        ignoreDuplicates: false,
      })
      .select(
        "id, url, name, price, price_recommended, price_per_major_unit, discount, deposit_amount, barcode, brand, image, pack, category, category_2, category_3, origin_id, priority, available, created_at, updated_at",
      )
      .single()

    // Clear categories cache when products are updated as they might introduce new categories
    if (!error) {
      try {
        const { clearCategoriesCache } = await import("@/lib/kv")
        await clearCategoriesCache()
      } catch (cacheError) {
        console.error("Failed to clear categories cache:", cacheError)
        // Don't fail the product operation if cache clearing fails
      }
    }

    return { data, error }
  },

  async getAllCategories({
    category1List = [],
    category2List = [],
    category3List = [],
  }: {
    category1List?: string[]
    category2List?: string[]
    category3List?: string[]
  }) {
    if (category3List.length > 0 && (category1List.length === 0 || category2List.length === 0)) {
      return {
        data: null,
        error: {
          message: "category_1 and category_2 are required when category_3 is specified",
          status: 400,
        },
      }
    }

    if (category2List.length > 0 && category1List.length === 0) {
      return {
        data: null,
        error: {
          message: "category_1 is required when category_2 is specified",
          status: 400,
        },
      }
    }

    const supabase = createClient()

    type CategoryRow = { category: string | null; category_2: string | null; category_3: string | null }

    // Use database function for efficient DISTINCT query
    const { data, error } = await supabase.rpc("get_distinct_categories")

    if (error) {
      return {
        data: null,
        error,
      }
    }

    const allCategories = (data ?? []) as CategoryRow[]

    const categories = [...new Set(allCategories.map((c) => c.category).filter(Boolean) as string[])].sort()
    const categories2 = [...new Set(allCategories.map((c) => c.category_2).filter(Boolean) as string[])].sort()
    const categories3 = [...new Set(allCategories.map((c) => c.category_3).filter(Boolean) as string[])].sort()

    let filtered3WayCategories = allCategories.filter((c) => c.category && c.category_2 && c.category_3)
    let filtered2WayCategories = allCategories.filter((c) => c.category && c.category_2)

    if (category1List.length > 0) {
      filtered3WayCategories = filtered3WayCategories.filter((c) => c.category && category1List.includes(c.category))
      filtered2WayCategories = filtered2WayCategories.filter((c) => c.category && category1List.includes(c.category))
    }

    if (category2List.length > 0) {
      filtered3WayCategories = filtered3WayCategories.filter(
        (c) => c.category_2 && category2List.includes(c.category_2),
      )
      filtered2WayCategories = filtered2WayCategories.filter(
        (c) => c.category_2 && category2List.includes(c.category_2),
      )
    }

    if (category3List.length > 0) {
      filtered3WayCategories = filtered3WayCategories.filter(
        (c) => c.category_3 && category3List.includes(c.category_3),
      )
    }

    const threeWayTuples = Array.from(
      new Set(
        filtered3WayCategories.map((c) =>
          JSON.stringify({
            category: c.category,
            category_2: c.category_2,
            category_3: c.category_3,
          }),
        ),
      ),
    ).map((str) => JSON.parse(str))

    const twoWayTuples = Array.from(
      new Set(
        filtered2WayCategories.map((c) =>
          JSON.stringify({
            category: c.category,
            category_2: c.category_2,
          }),
        ),
      ),
    ).map((str) => JSON.parse(str))

    // combine and sort all tuples
    const categoryTuples = [...threeWayTuples, ...twoWayTuples].sort((a, b) => {
      if (a.category !== b.category) return a.category.localeCompare(b.category)
      if (a.category_2 !== b.category_2) return a.category_2.localeCompare(b.category_2)
      const aCat3 = a.category_3 || ""
      const bCat3 = b.category_3 || ""
      return aCat3.localeCompare(bCat3)
    })

    return {
      data: {
        category: categories,
        category_2: categories2,
        category_3: categories3,
        tuples: categoryTuples,
      },
      error: null,
    }
  },

  async getRelatedStoreProducts(id: string, limit: number = 5) {
    const supabase = createClient()
    const { data: currentProduct, error } = await supabase.from("store_products").select("*").eq("id", id).single()

    if (error) {
      console.error("Error fetching store product:", error)
      return {
        data: null,
        error: error,
      }
    }

    if (!currentProduct) {
      return {
        data: null,
        error: "Product not found",
      }
    }

    // Get products with same brand
    const { data: sameBrandProducts, error: brandError } = await supabase
      .from("store_products")
      .select("*")
      .eq("brand", currentProduct.brand)
      .neq("id", id)
      .limit(limit)

    if (brandError) {
      console.error("Error fetching same brand products:", brandError)
      return {
        data: null,
        error: brandError,
      }
    }

    // Get products with same category
    const { data: sameCategoryProducts, error: categoryError } = await supabase
      .from("store_products")
      .select("*")
      .eq("category", currentProduct.category)
      .neq("id", id)
      .neq("brand", currentProduct.brand) // Exclude products we already found by brand
      .limit(limit)

    if (categoryError) {
      console.error("Error fetching same category products:", categoryError)
      return {
        data: null,
        error: categoryError,
      }
    }

    // Get products with similar name using text search
    const { data: similarNameProducts, error: nameError } = await supabase
      .from("store_products")
      .select("*")
      .textSearch("name", currentProduct.name?.split(" ").slice(0, 3).join(" & ") || "")
      .neq("id", id)
      .neq("brand", currentProduct.brand) // Exclude products we already found
      .not("category", "eq", currentProduct.category) // Exclude products we already found
      .limit(limit)

    if (nameError) {
      console.error("Error fetching similar name products:", nameError)
      return {
        data: null,
        error: nameError,
      }
    }

    // Combine all results, removing duplicates by id
    const allProducts = [...(sameBrandProducts || []), ...(sameCategoryProducts || []), ...(similarNameProducts || [])]
    const uniqueProducts = Array.from(new Map(allProducts.map((item) => [item.id, item])).values())

    return {
      data: uniqueProducts,
      error: null,
    }
  },

  async getAllEmptyByOriginId(origin: number) {
    const supabase = createClient()

    const { data, error } = await fetchAll(() =>
      supabase.from("store_products").select("*").is("name", null).eq("origin_id", origin),
    )

    if (error) {
      console.error("Error fetching products:", error)
      return { data: null, error }
    }

    return { data, error: null }
  },

  async getAllNullPriority({
    offset = 0,
    limit = 100,
    excludeRecentlyClassified = true,
    recentThresholdDays = 30,
    excludeManual = true,
  }: {
    offset?: number
    limit?: number
    excludeRecentlyClassified?: boolean
    recentThresholdDays?: number
    excludeManual?: boolean
  }) {
    const supabase = createClient()
    let query = supabase.from("store_products").select("*", { count: "exact" }).is("priority", null)

    // Exclude manually set priorities - they represent domain knowledge AI shouldn't override
    if (excludeManual) {
      query = query.or(`priority_source.is.null,priority_source.eq.ai`)
    }

    // Exclude products that were recently classified but ended up with null priority
    // This prevents re-evaluating products that the AI intentionally left at null
    if (excludeRecentlyClassified) {
      const thresholdDate = new Date(Date.now() - recentThresholdDays * 24 * 60 * 60 * 1000).toISOString()
      query = query.or(`priority_updated_at.is.null,priority_updated_at.lt.${thresholdDate}`)
    }

    return query.range(offset, offset + limit - 1)
  },

  async getAllByPriority(
    priority: number | null,
    {
      offset = 0,
      limit = 100,
      excludeRecentlyClassified = false,
      recentThresholdDays = 30,
      excludeManual = false,
    }: {
      offset?: number
      limit?: number
      excludeRecentlyClassified?: boolean
      recentThresholdDays?: number
      excludeManual?: boolean
    },
  ) {
    if (priority !== null && (priority < 0 || priority > 5 || !Number.isInteger(priority))) {
      return {
        data: null,
        error: {
          message: "Priority must be null or an integer between 0 and 5",
          status: 400,
        },
        count: 0,
      }
    }

    const supabase = createClient()
    let query = supabase.from("store_products").select("*", { count: "exact" }).eq("priority", priority)

    // Exclude manually set priorities - they represent domain knowledge AI shouldn't override
    if (excludeManual) {
      query = query.or(`priority_source.is.null,priority_source.eq.ai`)
    }

    // Optionally exclude products that were recently re-classified
    if (excludeRecentlyClassified) {
      const thresholdDate = new Date(Date.now() - recentThresholdDays * 24 * 60 * 60 * 1000).toISOString()
      query = query.or(`priority_updated_at.is.null,priority_updated_at.lt.${thresholdDate}`)
    }

    return query.range(offset, offset + limit - 1)
  },

  async getUnsyncedHighPriority() {
    const supabase = createClient()
    const { data, error } = await supabase.rpc("get_unsynced_high_priority_products") // TODO: fix this because sync job is not correct

    if (error) {
      console.error("Error fetching unsynced high priority products:", error)
    }

    return { data, error }
  },

  async getStaleByPriority({
    offset = 0,
    limit = 10,
    ignoreHours = false,
  }: {
    offset?: number
    limit?: number
    ignoreHours?: boolean
  }) {
    const isDev = process.env.NODE_ENV === "development"
    const priorityMap = [
      { level: 5, hours: 8 },
      { level: 4, hours: 12 },
      { level: 3, hours: 24 },
      { level: 2, hours: 1 },
      { level: 1, hours: 1 },
    ].filter(Boolean) as { level: number; hours: number }[]

    const supabase = createClient()
    const query = supabase
      .from("store_products")
      .select("*", { count: "exact" })
      .in("priority", isDev ? [5, 4, 3, 2, 1] : [5, 4, 3])
      .order("priority", { ascending: false })
      .range(offset, offset + limit - 1)

    if (!ignoreHours) {
      const priorityConditions = priorityMap.map(
        ({ level, hours }) =>
          `and(priority.eq.${level},updated_at.lt.${new Date(Date.now() - hours * 60 * 60 * 1000).toISOString()})`,
      )
      query.or(priorityConditions.join(","))
    }

    const { data, count, error } = await query

    return {
      data,
      error,
      pagination: {
        total: count ?? 0,
        offset,
        limit,
      },
    }
  },

  async addProductFromObject(sp: StoreProduct) {
    const supabase = createClient()
    const { data, error } = await supabase.from("store_products").insert([sp]).select().single()
    return { data, error }
  },

  /**
   * Updates the updated_at timestamp on a store product
   * Should only be called when a valid price point is recorded
   */
  async touchUpdatedAt(id: number) {
    const supabase = createClient()
    const { error } = await supabase.from("store_products").update({ updated_at: now() }).eq("id", id)

    if (error) {
      console.error("Error updating store product updated_at:", error)
    }

    return { error }
  },

  async getSameProductDifferentStores(id: string, limit: number = 10) {
    const supabase = createClient()
    const { data: currentProduct, error } = await supabase.from("store_products").select("*").eq("id", id).single()

    if (error) {
      console.error("Error fetching store product:", error)
      return {
        data: null,
        error: error,
      }
    }

    if (!currentProduct) {
      return {
        data: null,
        error: "Product not found",
      }
    }

    // Helper function to normalize product names for comparison
    const normalizeProductName = (name: string | null): string => {
      if (!name) return ""
      return name
        .toLowerCase()
        .replace(/\s+/g, " ") // normalize whitespace
        .replace(/[^\w\s]/g, "") // remove special characters
        .trim()
    }

    // Helper function to extract key words from product name
    const extractKeyWords = (name: string | null): string[] => {
      if (!name) return []
      const normalized = normalizeProductName(name)
      // Remove common filler words and keep meaningful terms
      const stopWords = new Set([
        "de",
        "da",
        "do",
        "com",
        "sem",
        "para",
        "por",
        "em",
        "na",
        "no",
        "e",
        "o",
        "a",
        "os",
        "as",
      ])
      return normalized
        .split(" ")
        .filter((word) => word.length > 2 && !stopWords.has(word))
        .slice(0, 5) // Take only first 5 meaningful words
    }

    // Helper function to calculate text similarity score
    const calculateSimilarity = (text1: string | null, text2: string | null): number => {
      if (!text1 || !text2) return 0
      const words1 = new Set(extractKeyWords(text1))
      const words2 = new Set(extractKeyWords(text2))

      if (words1.size === 0 && words2.size === 0) return 0
      if (words1.size === 0 || words2.size === 0) return 0

      const intersection = new Set([...words1].filter((x) => words2.has(x)))
      const union = new Set([...words1, ...words2])

      return intersection.size / union.size // Jaccard similarity
    }

    // Helper function to calculate price similarity
    const calculatePriceSimilarity = (price1: number | null, price2: number | null): number => {
      if (!price1 || !price2) return 0
      const ratio = Math.min(price1, price2) / Math.max(price1, price2)
      return ratio
    }

    // Get all products from different stores with same brand
    const sameBrandQuery = supabase
      .from("store_products")
      .select("*")
      .neq("origin_id", currentProduct.origin_id) // Different stores only
      .neq("id", id) // Exclude current product

    if (currentProduct.brand) {
      sameBrandQuery.eq("brand", currentProduct.brand)
    }

    const { data: sameBrandProducts, error: brandError } = await sameBrandQuery.limit(limit * 3) // Get more to filter

    if (brandError) {
      console.error("Error fetching same brand products:", brandError)
      return {
        data: null,
        error: brandError,
      }
    }

    // Skip category-based matching as categories are inconsistent across stores

    // Get products with similar names using text search from different stores
    let similarNameProducts: StoreProduct[] = []
    if (currentProduct.name) {
      const keyWords = extractKeyWords(currentProduct.name)
      if (keyWords.length > 0) {
        const searchTerm = keyWords.slice(0, 3).join(" & ") // Use top 3 key words
        const { data, error: nameError } = await supabase
          .from("store_products")
          .select("*")
          .textSearch("name", searchTerm)
          .neq("origin_id", currentProduct.origin_id)
          .neq("id", id)
          .limit(limit * 2)

        if (!nameError && data) {
          similarNameProducts = data
        }
      }
    }

    // Combine all results and calculate similarity scores
    const allCandidates = [...(sameBrandProducts || []), ...(similarNameProducts || [])]

    // Remove duplicates by id
    const uniqueCandidates = Array.from(new Map(allCandidates.map((item) => [item.id, item])).values())

    // Score each candidate
    const scoredCandidates = uniqueCandidates.map((candidate) => {
      let score = 0
      const factors: string[] = []

      // Brand match (highest weight)
      if (
        currentProduct.brand &&
        candidate.brand &&
        currentProduct.brand.toLowerCase() === candidate.brand.toLowerCase()
      ) {
        score += 50 // Increased from 40 since categories are unreliable
        factors.push("exact_brand")
      }

      // Name similarity (increased weight since it's more reliable than categories)
      const nameSimilarity = calculateSimilarity(currentProduct.name, candidate.name)
      if (nameSimilarity > 0.3) {
        score += nameSimilarity * 40 // Increased from 30
        factors.push(`name_sim_${(nameSimilarity * 100).toFixed(0)}%`)
      }

      // Price similarity (increased weight to compensate for removed category matching)
      if (currentProduct.price && candidate.price) {
        const priceSimilarity = calculatePriceSimilarity(currentProduct.price, candidate.price)
        if (priceSimilarity > 0.5) {
          score += priceSimilarity * 15 // Increased from 10
          factors.push(`price_sim_${(priceSimilarity * 100).toFixed(0)}%`)
        }
      }

      // Pack similarity (increased weight)
      if (currentProduct.pack && candidate.pack && currentProduct.pack.toLowerCase() === candidate.pack.toLowerCase()) {
        score += 10 // Increased from 5
        factors.push("same_pack")
      }

      return {
        ...candidate,
        similarity_score: score,
        similarity_factors: factors,
      }
    })

    // Filter candidates with minimum score and sort by score
    const filteredCandidates = scoredCandidates
      .filter((candidate) => candidate.similarity_score > 20) // Minimum threshold
      .sort((a, b) => b.similarity_score - a.similarity_score)
      .slice(0, limit)

    return {
      data: filteredCandidates,
      error: null,
    }
  },

  // ============================================================================
  // Scrape Status Queries
  // ============================================================================
  // These queries help understand and manage product scraping status.
  //
  // Key columns:
  // - `updated_at`: Last SUCCESSFUL scrape with valid price data
  // - `scraped_at`: Last scrape ATTEMPT (success, 404, or error)
  // - `available`: Current availability status (false = 404/removed)
  //
  // Derived states:
  // - Never scraped: scraped_at IS NULL
  // - Last scrape failed: scraped_at > updated_at (attempted but didn't succeed)
  // - Unavailable: available = false (product 404'd / removed from store)
  // - Stale: available = true but updated_at is old (needs refresh)
  // ============================================================================

  /**
   * Get unavailable products that haven't been checked recently
   * Use case: Retry 404'd products to see if they're back in stock
   *
   * @param daysAgo - Only include products not scraped in this many days
   * @param limit - Maximum number of products to return
   */
  async getUnavailableForRetry({ daysAgo = 7, limit = 100 }: { daysAgo?: number; limit?: number } = {}) {
    const supabase = createClient()
    const cutoffDate = new Date()
    cutoffDate.setDate(cutoffDate.getDate() - daysAgo)

    return supabase
      .from("store_products")
      .select("id, url, origin_id, name, scraped_at, updated_at")
      .eq("available", false)
      .lt("scraped_at", cutoffDate.toISOString())
      .order("scraped_at", { ascending: true }) // Oldest first
      .limit(limit)
  },

  /**
   * Get products that have never been scraped
   * Use case: Find products added via discovery that need initial scraping
   *
   * @param limit - Maximum number of products to return
   */
  async getNeverScraped({ limit = 100 }: { limit?: number } = {}) {
    const supabase = createClient()

    return supabase
      .from("store_products")
      .select("id, url, origin_id, created_at")
      .is("scraped_at", null)
      .not("url", "is", null) // Must have a URL to scrape
      .order("created_at", { ascending: true }) // Oldest first
      .limit(limit)
  },

  /**
   * Get products where the last scrape failed (but product is still marked available)
   * Use case: Identify products with temporary failures (500, timeout) that need retry
   *
   * Logic: scraped_at > updated_at means we attempted to scrape more recently
   * than we last succeeded, indicating the last attempt failed
   *
   * Note: Supabase JS client doesn't support column-to-column comparisons directly,
   * so we fetch candidates and filter in JS. For large datasets, consider creating
   * a database view or RPC function.
   *
   * @param limit - Maximum number of products to return
   */
  async getFailedLastScrape({ limit = 100 }: { limit?: number } = {}) {
    const supabase = createClient()

    // Fetch products that have both timestamps set (potential candidates)
    const { data, error } = await supabase
      .from("store_products")
      .select("id, url, origin_id, name, scraped_at, updated_at")
      .eq("available", true)
      .not("scraped_at", "is", null)
      .not("updated_at", "is", null)
      .order("scraped_at", { ascending: true })
      .limit(limit * 3) // Fetch extra since we'll filter some out

    if (error || !data) {
      return { data: null, error }
    }

    // Filter: scraped_at > updated_at (last scrape attempt was after last success)
    const filtered = data.filter((p) => new Date(p.scraped_at!) > new Date(p.updated_at!)).slice(0, limit)

    return { data: filtered, error: null }
  },

  /**
   * Get available products with stale data (not updated recently)
   * Use case: Schedule re-scraping for products that might have price changes
   *
   * @param daysAgo - Only include products not updated in this many days
   * @param limit - Maximum number of products to return
   */
  async getStaleProducts({ daysAgo = 30, limit = 100 }: { daysAgo?: number; limit?: number } = {}) {
    const supabase = createClient()
    const cutoffDate = new Date()
    cutoffDate.setDate(cutoffDate.getDate() - daysAgo)

    return supabase
      .from("store_products")
      .select("id, url, origin_id, name, updated_at, scraped_at, priority")
      .eq("available", true)
      .lt("updated_at", cutoffDate.toISOString())
      .order("priority", { ascending: false, nullsFirst: false }) // High priority first
      .order("updated_at", { ascending: true }) // Then oldest first
      .limit(limit)
  },

  /**
   * Get count of products by scrape status
   * Use case: Dashboard metrics, monitoring scrape health
   */
  async getScrapeStatusCounts() {
    const supabase = createClient()

    const [neverScraped, unavailable, available] = await Promise.all([
      // Never scraped
      supabase
        .from("store_products")
        .select("id", { count: "exact", head: true })
        .is("scraped_at", null)
        .not("url", "is", null),
      // Unavailable (404'd)
      supabase.from("store_products").select("id", { count: "exact", head: true }).eq("available", false),
      // Available
      supabase.from("store_products").select("id", { count: "exact", head: true }).eq("available", true),
    ])

    return {
      neverScraped: neverScraped.count ?? 0,
      unavailable: unavailable.count ?? 0,
      available: available.count ?? 0,
      total: (neverScraped.count ?? 0) + (unavailable.count ?? 0) + (available.count ?? 0),
    }
  },
}
