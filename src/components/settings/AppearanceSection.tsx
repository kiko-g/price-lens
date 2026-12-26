"use client"

import { useTranslations } from "next-intl"

import { LanguageToggle } from "@/components/layout/LanguageToggle"
import { ThemeToggle } from "@/components/layout/ThemeToggle"

export function AppearanceSection() {
  const t = useTranslations("profile.settings")
  const tCommon = useTranslations("common")

  return (
    <section className="space-y-3" aria-labelledby="settings-appearance-heading">
      <h2 id="settings-appearance-heading" className="text-base font-semibold">
        {tCommon("labels.appearance")}
      </h2>
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="text-sm font-medium">{tCommon("labels.theme")}</p>
          <p className="text-muted-foreground text-xs">{t("appearance.themeHint")}</p>
        </div>
        <ThemeToggle />
      </div>
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="text-sm font-medium">{tCommon("labels.language")}</p>
          <p className="text-muted-foreground text-xs">{t("appearance.languageHint")}</p>
        </div>
        <LanguageToggle variant="segmented" />
      </div>
    </section>
  )
}
