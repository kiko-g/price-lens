import { Suspense } from "react"
import type { Metadata } from "next"
import { defaultMetadata } from "@/lib/brand/metadata"
import { getHomeStats } from "@/lib/queries/home-stats"
import { getHomepageDrops } from "@/lib/queries/homepage-drops"
import { createClient } from "@/lib/supabase/server"
import { resolveUser } from "@/lib/supabase/tools"
import { Layout } from "@/components/layout"
import { GuestHome } from "@/components/home/GuestHome"
import { HomeDropGrid } from "@/components/home/HomeDropGrid"
import { MiniProductCardSkeleton } from "@/components/products/MiniProductCardSkeleton"
import { PersonalizedDashboard } from "@/components/home/PersonalizedDashboard"

export async function generateMetadata(): Promise<Metadata> {
  return defaultMetadata()
}

function DropGridSkeleton() {
  return (
    <div aria-busy="true" className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
      {Array.from({ length: 4 }, (_, index) => (
        <MiniProductCardSkeleton key={index} />
      ))}
    </div>
  )
}

async function Drops({ pending }: { pending: ReturnType<typeof getHomepageDrops> }) {
  return <HomeDropGrid products={await pending} />
}

export default async function Home() {
  const pendingDrops = getHomepageDrops()
  const user = await resolveUser(createClient())
  const drops = (
    <Suspense fallback={<DropGridSkeleton />}>
      <Drops pending={pendingDrops} />
    </Suspense>
  )
  return (
    <Layout>
      <main className="w-full">
        {user ? (
          <PersonalizedDashboard>{drops}</PersonalizedDashboard>
        ) : (
          <GuestHome stats={getHomeStats()}>{drops}</GuestHome>
        )}
      </main>
    </Layout>
  )
}
