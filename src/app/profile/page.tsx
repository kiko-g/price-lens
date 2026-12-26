import { getTranslations } from "next-intl/server"

import { AccountSection } from "@/components/settings/AccountSection"
import { AppearanceSection } from "@/components/settings/AppearanceSection"
import { ContactSection } from "@/components/settings/ContactSection"
import { DeleteDataSection } from "@/components/settings/DeleteDataSection"
import { PreferredStoresSection } from "@/components/settings/PreferredStoresSection"
import { Separator } from "@/components/ui/separator"

export default async function SettingsPage() {
  const t = await getTranslations("profile.settings")

  return (
    <div className="container mx-auto max-w-2xl space-y-6 p-4 pt-6 pb-10 md:pt-8">
      <h1 className="text-2xl font-semibold tracking-tight">{t("title")}</h1>
      <AccountSection />
      <Separator />
      <PreferredStoresSection />
      <Separator />
      <AppearanceSection />
      <Separator />
      <ContactSection />
      <DeleteDataSection />
    </div>
  )
}
