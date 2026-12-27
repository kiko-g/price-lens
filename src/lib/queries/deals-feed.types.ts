import type { DealSort } from "@/lib/business/deals"
import type { StoreProductWithMeta } from "@/lib/queries/store-products/types"

export interface DealsFeedPagination {
  page: number
  limit: number
  totalCount: null
  totalPages: null
  hasNextPage: boolean
  hasPreviousPage: boolean
}

export interface DealsFeedResult {
  data: StoreProductWithMeta[]
  pagination: DealsFeedPagination
  error: { message: string; code?: string } | null
}

export interface QueryDealsFeedParams {
  page?: number
  limit?: number
  originId?: number
  /** Canonical category id; includes its descendants. */
  categoryId?: number
  /** Whole percent, e.g. 20 for deals of at least 20%. */
  minDiscount?: number
  sort?: DealSort
}
