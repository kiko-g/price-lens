import Link from "next/link"
import { HeartIcon, ArrowRightIcon } from "lucide-react"
import { getTranslations } from "next-intl/server"

import { Button } from "@/components/ui/button"

export async function GuestFavoritesPrompt() {
  const t = await getTranslations("home.guestFavorites")
  return (
    <section
      aria-labelledby="guest-favorites-heading"
      className="bg-card flex flex-wrap items-center gap-x-4 gap-y-3 rounded-xl border p-4 sm:p-5"
    >
      <HeartIcon aria-hidden className="text-primary bg-primary/10 size-10 shrink-0 rounded-lg p-2.5" />
      <div className="min-w-0 flex-1 basis-48">
        <h2 id="guest-favorites-heading" className="font-semibold tracking-tight">
          {t("title")}
        </h2>
        <p className="text-muted-foreground mt-1 text-sm leading-relaxed">{t("body")}</p>
      </div>
      <Button asChild variant="outline" className="max-sm:w-full">
        <Link href="/favorites">
          {t("cta")} <ArrowRightIcon aria-hidden />
        </Link>
      </Button>
    </section>
  )
}
