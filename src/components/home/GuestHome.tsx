import { Suspense, type ReactNode } from "react"
import { getTranslations } from "next-intl/server"

import { HeroEmphasis } from "@/components/i18n/rich-tags"
import { ChainQuickFilters } from "@/components/home/ChainQuickFilters"
import { EntryPointGrid } from "@/components/home/EntryPointGrid"
import { FreshnessBadge } from "@/components/home/FreshnessBadge"
import { GuestAccountPrompt } from "@/components/home/GuestAccountPrompt"
import { HomeSearchBar } from "@/components/home/HomeSearchBar"
import { MarketPulseCard } from "@/components/home/MarketPulseCard"
import type { HomeStats } from "@/lib/queries/home-stats"

async function MarketSummary({ pending }: { pending: Promise<HomeStats> }) {
  const [stats, t] = await Promise.all([pending, getTranslations("home.chainFilters")])
  if (!stats.computedAt) return null
  return (
    <div className="grid gap-6 border-t pt-6 xl:grid-cols-2">
      <div>
        <MarketPulseCard stats={stats} />
        <FreshnessBadge computedAt={stats.computedAt} className="mt-3" />
      </div>
      {stats.perStore.length > 0 && (
        <section aria-labelledby="guest-chains-heading">
          <h2 id="guest-chains-heading" className="mb-3 text-sm font-semibold tracking-tight">
            {t("heading")}
          </h2>
          <ChainQuickFilters perStore={stats.perStore} />
        </section>
      )}
    </div>
  )
}

export async function GuestHome({ stats, children }: { stats: Promise<HomeStats>; children: ReactNode }) {
  const t = await getTranslations("home.hero")
  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-7 px-4 py-5 sm:gap-9 lg:px-8 lg:py-8">
      <section className="border-border bg-card rounded-2xl border p-5 sm:p-7 lg:grid lg:grid-cols-[1.1fr_1fr] lg:items-end lg:gap-8 xl:p-9">
        <div>
          <p className="eyebrow text-primary mb-3">{t("kicker")}</p>
          <h1 className="text-foreground max-w-xl text-4xl leading-[1.03] font-bold tracking-[-0.045em] text-balance sm:text-5xl xl:text-6xl">
            {t.rich("title", { em: HeroEmphasis })}
          </h1>
          <p className="text-muted-foreground mt-3 max-w-lg text-sm leading-relaxed sm:text-base">{t("lead")}</p>
        </div>
        <div className="mt-5 lg:mt-0">
          <HomeSearchBar />
        </div>
      </section>
      <EntryPointGrid />
      {children}
      <Suspense fallback={null}>
        <MarketSummary pending={stats} />
      </Suspense>
      <GuestAccountPrompt />
    </div>
  )
}
