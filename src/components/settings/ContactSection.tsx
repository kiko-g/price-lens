import Link from "next/link"
import { getTranslations } from "next-intl/server"
import { BugIcon, MailIcon, PlusIcon } from "lucide-react"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

const contactLinks = [
  { key: "questions", icon: MailIcon, href: "mailto:kikojpgoncalves@gmail.com" },
  { key: "bug", icon: BugIcon, href: "https://github.com/kiko-g/pricelens/issues" },
  { key: "feature", icon: PlusIcon, href: "https://github.com/kiko-g/pricelens/issues" },
] as const

export async function ContactSection() {
  const t = await getTranslations("profile.settings.contact")

  return (
    <section className="space-y-3" aria-labelledby="settings-contact-heading">
      <h2 id="settings-contact-heading" className="text-base font-semibold">
        {t("title")}
      </h2>
      <div className="grid gap-3 md:grid-cols-3">
        {contactLinks.map((item) => (
          <Link key={item.key} href={item.href} className="block">
            <Card className="hover:bg-accent hover:text-accent-foreground h-full transition-colors">
              <CardHeader className="p-4 pb-0">
                <CardTitle className="flex items-center gap-2 text-sm font-semibold">
                  <item.icon className="h-4 w-4 shrink-0" />
                  {t(`links.${item.key}.title`)}
                </CardTitle>
              </CardHeader>
              <CardContent className="p-4 pt-1.5">
                <p className="text-muted-foreground text-xs">{t(`links.${item.key}.description`)}</p>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>
    </section>
  )
}
