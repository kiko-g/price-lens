import { Suspense } from "react"
import { Metadata } from "next"
import Link from "next/link"
import { dehydrate, HydrationBoundary, QueryClient } from "@tanstack/react-query"
import { getTranslations } from "next-intl/server"

import { pageMetadataFromKey } from "@/lib/config"
import { userQueries } from "@/lib/queries/user"
import { favoriteQueries, type FavoritesQueryParams, type FavoritesSortType } from "@/lib/queries/favorites"
import { generateQueryKey } from "@/hooks/useFavoritesFiltered"
import type { SearchType } from "@/types/business"

import { FavoritesShowcase } from "@/components/favorites/FavoritesShowcase"
import { ProductGridWrapper } from "@/components/products/ProductGridWrapper"
import { StoreProductCardSkeleton } from "@/components/products/skeletons/StoreProductCardSkeleton"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { EmptyStateView } from "@/components/ui/combo/state-views"
import { Footer } from "@/components/layout/Footer"
import { HideFooter } from "@/contexts/FooterContext"

import { HeartIcon } from "lucide-react"

export async function generateMetadata(): Promise<Metadata> {
  return pageMetadataFromKey("favorites")
}

const LIMIT = 20

/**
 * Mirrors the client-side buildQueryParams (in FavoritesShowcase)
 * so the server prefetch uses the exact same query key the client will.
 */
function buildServerQueryParams(params: { [key: string]: string | undefined }, limit: number): FavoritesQueryParams {
  const qp: FavoritesQueryParams = {
    pagination: {
      page: Math.max(1, parseInt(params.page ?? "1", 10) || 1),
      limit,
    },
    sort: {
      sortBy: (params.sort ?? "recently-added") as FavoritesSortType,
    },
    flags: {
      onlyDiscounted: params.discounted === "true",
      ...((params.pc === "drop" || params.pc === "increase") && { priceChange: params.pc }),
    },
  }

  const q = params.q?.trim()
  if (q) {
    qp.search = { query: q, searchIn: (params.t ?? "any") as SearchType }
  }

  if (params.origin) {
    const ids = params.origin
      .split(",")
      .map((v) => parseInt(v, 10))
      .filter((v) => !isNaN(v))
    if (ids.length === 1) qp.origin = { originIds: ids[0] }
    else if (ids.length > 1) qp.origin = { originIds: ids }
  }

  return qp
}

function LoadingFallback() {
  return (
    <div className="flex w-full flex-col gap-3 p-4 lg:h-full lg:overflow-y-auto">
      <Skeleton className="h-12 w-full" />
      <ProductGridWrapper className="w-full">
        {Array.from({ length: LIMIT }).map((_, i) => (
          <StoreProductCardSkeleton key={i} />
        ))}
      </ProductGridWrapper>
    </div>
  )
}

async function GuestFavorites() {
  const t = await getTranslations("favoritesPage.guest")

  return (
    <main className="flex items-center justify-center lg:h-[calc(100dvh-var(--header-height))] lg:overflow-hidden">
      <HideFooter />
      <div className="container mx-auto max-w-2xl px-4 py-6">
        <EmptyStateView
          icon={HeartIcon}
          title={t("title")}
          message={t("description")}
          actions={
            <div className="flex w-full flex-col gap-3">
              <div className="flex flex-col gap-2 sm:flex-row sm:justify-center">
                <Button asChild>
                  <Link href="/products">{t("browseProducts")}</Link>
                </Button>
                <Button variant="outline" asChild>
                  <Link href="/deals">{t("seeDeals")}</Link>
                </Button>
              </div>
              <Link
                href="/login?next=/favorites"
                className="text-muted-foreground text-sm underline-offset-4 hover:underline"
              >
                {t("haveAccount")}
              </Link>
            </div>
          }
        />
      </div>
    </main>
  )
}

interface PageProps {
  searchParams: Promise<{ [key: string]: string | undefined }>
}

export default async function FavoritesPage({ searchParams }: PageProps) {
  const { data: user } = await userQueries.getCurrentUser()
  if (!user) {
    return <GuestFavorites />
  }

  const params = await searchParams
  const queryParams = buildServerQueryParams(params, LIMIT)

  const queryClient = new QueryClient()
  await queryClient.prefetchQuery({
    queryKey: generateQueryKey(queryParams),
    queryFn: () => favoriteQueries.getUserFavoritesFiltered(user.id, queryParams),
  })

  return (
    <main className="lg:h-[calc(100dvh-var(--header-height))] lg:overflow-hidden">
      <HideFooter />
      <HydrationBoundary state={dehydrate(queryClient)}>
        <Suspense fallback={<LoadingFallback />}>
          <FavoritesShowcase limit={LIMIT}>
            <Footer className="bg-transparent px-0 pt-4 pb-0 sm:px-0 sm:pt-4 sm:pb-0 lg:px-0 lg:pt-4 lg:pb-0 dark:bg-transparent" />
          </FavoritesShowcase>
        </Suspense>
      </HydrationBoundary>
    </main>
  )
}
