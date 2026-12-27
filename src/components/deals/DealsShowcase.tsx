"use client"

import { rememberCatalogPage, useSaveCatalogPage } from "@/hooks/useSaveCatalogPage"
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { useSearchParams, usePathname, useRouter } from "next/navigation"
import { useTranslations } from "next-intl"
import type { StoreProductWithMeta } from "@/lib/queries/store-products/types"
import type { DealSort } from "@/lib/business/deals"

import { StoreProductCard } from "@/components/products/StoreProductCard"
import { ProductGridWrapper } from "@/components/products/ProductGridWrapper"
import { ProductBatchMilestone } from "@/components/products/store-products-showcase/ProductBatchMilestone"
import { BottomPagination, PaginationControls } from "@/components/products/store-products-showcase/PaginationControls"
import { DealsFilterBar } from "@/components/deals/DealsFilterBar"
import { DealsStoreFilter } from "@/components/deals/DealsStoreFilter"
import { buildDealsHref, parseDealsSearchParams, type DealsUrlUpdates } from "@/components/deals/deals-url"
import { useMediaQuery } from "@/hooks/useMediaQuery"
import { fetchDeals, useDealCategories, useDeals, type DealsQueryParams } from "@/hooks/useDeals"
import { DEFAULT_DEALS_PAGE_LIMIT } from "@/lib/queries/deals-constants"

import { Loader2Icon, StoreIcon } from "lucide-react"
import { Button } from "@/components/ui/button"

const LIMIT = DEFAULT_DEALS_PAGE_LIMIT

export function DealsShowcase() {
  const t = useTranslations("deals")
  const tPag = useTranslations("deals.pagination")
  const searchParams = useSearchParams()
  const pathname = usePathname()
  const router = useRouter()
  const isDesktop = useMediaQuery("(min-width: 1024px)")

  const urlState = useMemo(() => parseDealsSearchParams(searchParams), [searchParams])
  const { origin: originId, category: categoryId, minDiscount, sort } = urlState
  // Mobile always starts at page 1 and appends pages with infinite scroll.
  const currentPage = isDesktop ? urlState.page : 1
  const filters = useMemo(
    () => ({ limit: LIMIT, origin: originId, category: categoryId, minDiscount, sort }),
    [originId, categoryId, minDiscount, sort],
  ) satisfies Omit<DealsQueryParams, "page">

  const {
    data: products,
    pagination,
    isLoading,
    isFetching,
    isError,
    refetch,
  } = useDeals({ ...filters, page: currentPage })
  const { data: categories = [] } = useDealCategories({ origin: originId, minDiscount })

  const [mobileExtraProducts, setMobileExtraProducts] = useState<StoreProductWithMeta[]>([])
  useSaveCatalogPage(products)
  const [mobilePage, setMobilePage] = useState(1)
  const [pageFailed, setPageFailed] = useState(false)
  const pageRequest = useRef<AbortController | null>(null)
  const tCommon = useTranslations("common")
  const [isLoadingMore, setIsLoadingMore] = useState(false)
  const [mobileHasMore, setMobileHasMore] = useState(true)
  const [showLoadingMoreUi, setShowLoadingMoreUi] = useState(false)
  const sentinelRef = useRef<HTMLDivElement>(null)

  const filterIdentity = useMemo(() => JSON.stringify(filters), [filters])
  useEffect(() => () => pageRequest.current?.abort(), [filterIdentity])

  const prevFilterIdentity = useRef(filterIdentity)
  useEffect(() => {
    if (prevFilterIdentity.current !== filterIdentity) {
      setPageFailed(false)
      setMobileExtraProducts([])
      setMobilePage(1)
      setMobileHasMore(true)
      prevFilterIdentity.current = filterIdentity
    }
  }, [filterIdentity])

  useEffect(() => {
    if (pagination && mobilePage === 1) {
      setMobileHasMore(pagination.hasNextPage)
    }
  }, [pagination, mobilePage])

  useEffect(() => {
    if (!isLoadingMore) {
      setShowLoadingMoreUi(false)
      return
    }
    const timer = window.setTimeout(() => setShowLoadingMoreUi(true), 220)
    return () => window.clearTimeout(timer)
  }, [isLoadingMore])

  const displayProducts = isDesktop ? products : [...products, ...mobileExtraProducts]

  const handleLoadMore = useCallback(async () => {
    if (pageRequest.current || !mobileHasMore) return
    const controller = new AbortController()
    pageRequest.current = controller
    setPageFailed(false)
    const nextPage = mobilePage + 1
    setIsLoadingMore(true)
    try {
      const result = await fetchDeals({ ...filters, page: nextPage }, controller.signal)
      if (controller.signal.aborted) return
      setMobileExtraProducts((prev) => [...prev, ...result.data])
      rememberCatalogPage(result.data)
      setMobilePage(nextPage)
      setMobileHasMore(result.pagination.hasNextPage)
    } catch (error) {
      if (!controller.signal.aborted) {
        console.warn("[catalog] Next page failed", error)
        setPageFailed(true)
      }
    } finally {
      pageRequest.current = null
      setIsLoadingMore(false)
    }
  }, [mobileHasMore, mobilePage, filters])

  useEffect(() => {
    if (isDesktop || !mobileHasMore || pageFailed || isFetching) return
    const sentinel = sentinelRef.current
    if (!sentinel) return
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !isLoadingMore && !isLoading) {
          handleLoadMore()
        }
      },
      { rootMargin: "300px" },
    )
    observer.observe(sentinel)
    return () => observer.disconnect()
  }, [isDesktop, mobileHasMore, pageFailed, isFetching, isLoadingMore, isLoading, handleLoadMore])

  const navigateUrl = useCallback(
    (updates: DealsUrlUpdates) => {
      router.replace(buildDealsHref(pathname, searchParams, updates), { scroll: false })
    },
    [pathname, router, searchParams],
  )

  const handlePageChange = (newPage: number) => {
    navigateUrl({ page: newPage })
    window.scrollTo({ top: 0, behavior: "smooth" })
  }

  const hasFilters = originId != null || categoryId != null || minDiscount != null
  const clearFilters = () => navigateUrl({ origin: null, category: null, minDiscount: null })

  const totalPages = pagination?.totalPages ?? null
  const hasNextPage = pagination?.hasNextPage ?? false
  const hasResults = displayProducts.length > 0
  const showingFrom = hasResults ? (currentPage - 1) * LIMIT + 1 : 0
  const showingTo = isDesktop ? (currentPage - 1) * LIMIT + products.length : displayProducts.length

  const showSkeletons = isLoading && displayProducts.length === 0
  const showOverlay = isFetching && products.length > 0 && !isLoading

  return (
    <div className="max-w-10xl mx-auto w-full px-4 py-6 lg:px-8 lg:py-8">
      <div className="mb-6 space-y-1">
        <h1 className="text-2xl font-bold tracking-tight lg:text-3xl">{t("page.title")}</h1>
        <p className="text-muted-foreground text-sm lg:text-base">{t("page.subtitle")}</p>
      </div>

      <div className="mb-5 flex flex-col gap-3">
        <DealsStoreFilter originId={originId} onSelect={(origin) => navigateUrl({ origin })} />
        <DealsFilterBar
          categories={categories}
          categoryId={categoryId}
          minDiscount={minDiscount}
          sort={sort}
          onCategoryChange={(category) => navigateUrl({ category })}
          onMinDiscountChange={(min) => navigateUrl({ minDiscount: min })}
          onSortChange={(next: DealSort) => navigateUrl({ sort: next })}
        />
      </div>

      {isError && (
        <div className="border-destructive/30 bg-destructive/5 mb-6 flex flex-col gap-3 rounded-xl border p-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-destructive text-sm font-medium">{t("error.message")}</p>
          <Button type="button" variant="outline" size="sm" onClick={() => refetch()}>
            {t("error.retry")}
          </Button>
        </div>
      )}

      {showSkeletons ? (
        <div className="text-muted-foreground flex flex-col gap-3 py-8 text-center text-sm">
          <Loader2Icon className="mx-auto size-8 animate-spin opacity-60" aria-hidden />
          <span>{t("states.loading")}</span>
        </div>
      ) : !isError && displayProducts.length === 0 ? (
        <EmptyDeals onClearFilters={hasFilters ? clearFilters : undefined} />
      ) : hasResults ? (
        <>
          <div className="text-muted-foreground mb-4 hidden w-full items-center justify-between text-sm lg:flex">
            <span>{tPag("showingRange", { from: showingFrom, to: showingTo })}</span>
            <PaginationControls
              currentPage={currentPage}
              totalPages={totalPages}
              hasNextPage={hasNextPage}
              isLoading={isLoading}
              onPageChange={handlePageChange}
              namespace="deals.pagination"
            />
          </div>

          <div className="relative">
            {showOverlay && (
              <div role="status" className="pointer-events-none absolute inset-x-0 top-0 z-10 h-1 overflow-hidden">
                <span className="sr-only">{t("states.loading")}</span>
                <div className="bg-primary h-full w-1/3 motion-safe:animate-[progressSlide_1s_ease-in-out_infinite]" />
              </div>
            )}
            <ProductGridWrapper className="w-full">
              {displayProducts.flatMap((product, idx) => {
                const nodes: ReactNode[] = [<StoreProductCard key={product.id} sp={product} imagePriority={idx < 2} />]
                if (!isDesktop && (idx + 1) % LIMIT === 0 && idx + 1 < displayProducts.length) {
                  nodes.push(
                    <ProductBatchMilestone key={`batch-${idx + 1}`} loaded={idx + 1} namespace="deals.batch" />,
                  )
                }
                return nodes
              })}
            </ProductGridWrapper>
          </div>

          <div className="hidden lg:block">
            <BottomPagination
              currentPage={currentPage}
              totalPages={totalPages}
              showingFrom={showingFrom}
              showingTo={showingTo}
              totalCount={null}
              hasNextPage={hasNextPage}
              onPageChange={handlePageChange}
              namespace="deals.pagination"
            />
          </div>

          <div className="my-6 flex flex-col items-center gap-3 lg:hidden">
            {mobileHasMore ? (
              <>
                {pageFailed ? (
                  <div role="status" className="flex items-center gap-3 text-sm">
                    {tCommon("states.error")}
                    <button type="button" className="min-h-11 underline" onClick={handleLoadMore}>
                      {tCommon("actions.retry")}
                    </button>
                  </div>
                ) : (
                  <div ref={sentinelRef} className="h-px w-full" aria-hidden />
                )}
                {showLoadingMoreUi && (
                  <div className="text-muted-foreground flex items-center gap-2">
                    <Loader2Icon className="h-4 w-4 animate-spin" />
                    <span className="text-xs">{t("states.loadingMore")}</span>
                  </div>
                )}
                <p className="text-muted-foreground text-center text-xs">
                  {t("mobile.scrollHint", { count: displayProducts.length })}
                </p>
              </>
            ) : (
              <p className="text-muted-foreground text-center text-xs">{t("mobile.endOfList")}</p>
            )}
          </div>
        </>
      ) : null}
    </div>
  )
}

function EmptyDeals({ onClearFilters }: { onClearFilters?: () => void }) {
  const t = useTranslations("deals")
  return (
    <div className="flex flex-col items-center justify-center gap-4 py-20 text-center">
      <StoreIcon className="text-muted-foreground size-12 opacity-40" aria-hidden />
      <p className="text-muted-foreground max-w-md text-sm text-pretty">{t("empty.all")}</p>
      {onClearFilters && (
        <Button type="button" variant="outline" size="sm" onClick={onClearFilters}>
          {t("filters.clear")}
        </Button>
      )}
    </div>
  )
}
