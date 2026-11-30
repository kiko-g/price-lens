import { getTranslations } from "next-intl/server"
import { Skeleton } from "@/components/ui/skeleton"

export default async function RootLoading() {
  const t = await getTranslations("common.states")
  return (
    <div className="mx-auto w-full max-w-7xl space-y-4 p-4 sm:p-8" role="status" aria-busy="true">
      <span className="sr-only">{t("loading")}</span>
      <Skeleton className="h-9 w-2/3 max-w-sm" />
      <Skeleton className="h-12 w-full max-w-xl" />
    </div>
  )
}
