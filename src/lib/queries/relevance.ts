import "server-only"

import { createAdminClient } from "@/lib/supabase/server"
import {
  RELEVANCE_DAILY_THRESHOLD,
  RELEVANCE_LOW_THRESHOLD,
  RELEVANCE_WEIGHTS,
  type RelevanceComparison,
  type RelevanceRun,
} from "@/lib/business/relevance"

export async function computeStoreProductRelevance(): Promise<RelevanceRun> {
  const supabase = createAdminClient()
  const { data, error } = await supabase.rpc("compute_store_product_relevance", { p_weights: RELEVANCE_WEIGHTS })
  if (error) throw new Error(`compute_store_product_relevance failed: ${error.message}`)
  return data as unknown as RelevanceRun
}

export async function getRelevanceLastRun(): Promise<RelevanceRun | null> {
  const supabase = createAdminClient()
  const { data, error } = await supabase
    .from("app_settings")
    .select("value")
    .eq("key", "relevance_last_run")
    .maybeSingle()
  if (error) throw new Error(`relevance_last_run lookup failed: ${error.message}`)
  return (data?.value as unknown as RelevanceRun | undefined) ?? null
}

export async function getRelevanceComparison(limit = 25): Promise<RelevanceComparison> {
  const supabase = createAdminClient()
  const { data, error } = await supabase.rpc("get_relevance_priority_comparison", {
    p_daily_threshold: RELEVANCE_DAILY_THRESHOLD,
    p_low_threshold: RELEVANCE_LOW_THRESHOLD,
    p_limit: limit,
  })
  if (error) throw new Error(`get_relevance_priority_comparison failed: ${error.message}`)
  return data as unknown as RelevanceComparison
}
