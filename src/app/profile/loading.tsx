import { Skeleton } from "@/components/ui/skeleton"
import { Separator } from "@/components/ui/separator"
import { AccountSectionSkeleton } from "@/components/settings/AccountSection"

export default function SettingsLoading() {
  return (
    <div className="container mx-auto max-w-2xl space-y-6 p-4 pt-6 pb-10 md:pt-8">
      <Skeleton className="h-8 w-40" />
      <AccountSectionSkeleton />
      <Separator />
      <div className="space-y-3">
        <Skeleton className="h-5 w-48" />
        <Skeleton className="h-4 w-full max-w-sm" />
        <Skeleton className="h-[146px] w-full rounded-lg" />
      </div>
      <Separator />
      <div className="space-y-3">
        <Skeleton className="h-5 w-28" />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
      </div>
    </div>
  )
}
