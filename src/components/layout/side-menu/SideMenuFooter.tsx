"use client"

import Link from "next/link"
import { useEffect, useState } from "react"
import { useTranslations } from "next-intl"

import { siteConfig } from "@/lib/config"
import { isEmbeddedAppShell } from "@/lib/app-shell"
import { navItems } from "@/lib/navigation/model"
import { GithubIcon } from "@/components/icons"
import { LanguageToggle } from "@/components/layout/LanguageToggle"
import { ThemeToggle } from "@/components/layout/ThemeToggle"

export function SideMenuFooter({ onNavigate }: { onNavigate: () => void }) {
  const tNav = useTranslations("nav")
  const tMenu = useTranslations("layout.navSheet")
  const [installed, setInstalled] = useState(false)

  useEffect(() => {
    setInstalled(isEmbeddedAppShell())
  }, [])

  const links = navItems("mobile", "secondary").filter((item) => !(installed && item.key === "getTheApp"))

  return (
    <div className="flex items-center gap-1 px-3 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom,0px))]">
      <div className="flex min-w-0 flex-1 items-center gap-1">
        {links.map((item) => (
          <Link
            key={item.key}
            href={item.href}
            onClick={onNavigate}
            className="text-muted-foreground hover:text-foreground hover:bg-foreground/5 rounded-full px-2.5 py-1.5 text-[13px] whitespace-nowrap transition-colors"
          >
            {tNav(item.key)}
          </Link>
        ))}
      </div>
      <LanguageToggle variant="compact" className="overflow-hidden rounded-full" />
      <ThemeToggle size="icon-sm" variant="ghost" className="text-muted-foreground rounded-full" />
      <Link
        href={siteConfig.links.repo}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={tMenu("openSource")}
        className="text-muted-foreground hover:text-foreground hover:bg-foreground/5 flex size-8 items-center justify-center rounded-full transition-colors"
      >
        <GithubIcon className="size-3.5 fill-current" />
      </Link>
    </div>
  )
}
