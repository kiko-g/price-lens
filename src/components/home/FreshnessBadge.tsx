import { getFormatter, getTranslations } from "next-intl/server"
import { CircleCheckIcon } from "lucide-react"
import { MIDDLE_DOT } from "@/lib/i18n/formatting-glyphs"
import { cn } from "@/lib/utils"

export async function FreshnessBadge({ computedAt, className }: { computedAt: string | null; className?: string }) {
  if (!computedAt) return null
  const [t, format] = await Promise.all([getTranslations("home.freshness"), getFormatter()])
  const label = t("asOf", { date: format.dateTime(new Date(computedAt), "dateTime") })

  return (
    <div className={cn("text-muted-foreground flex items-center gap-1.5 text-xs", className)}>
      <CircleCheckIcon className="size-3 text-emerald-500" />
      <span>{label}</span>
      <span className="mx-1">{MIDDLE_DOT}</span>
      <span>{t("trackingSince")}</span>
    </div>
  )
}
