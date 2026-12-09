"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { useTranslations } from "next-intl"
import { DownloadIcon, XIcon } from "lucide-react"
import { cn } from "@/lib/utils"
import { useBrand } from "@/contexts/BrandContext"

interface PWAInstallBannerProps {
  visible: boolean
  forceDesktop?: boolean
  /** Sits in the bottom chrome stack. The stack owns safe area and hide-on-scroll. */
  embedded?: boolean
  onInstall: () => void
  onDismiss: () => void
  hasNativePrompt: boolean
}

export function PWAInstallBanner({
  visible,
  forceDesktop,
  embedded = false,
  onInstall,
  onDismiss,
  hasNativePrompt,
}: PWAInstallBannerProps) {
  const [mounted, setMounted] = useState(false)
  const [animateIn, setAnimateIn] = useState(false)
  const t = useTranslations("pwa.banner")
  const brand = useBrand()

  useEffect(() => {
    if (visible) {
      setMounted(true)
      requestAnimationFrame(() => {
        requestAnimationFrame(() => setAnimateIn(true))
      })
    } else if (mounted) {
      setAnimateIn(false)
      const timer = setTimeout(() => setMounted(false), 300)
      return () => clearTimeout(timer)
    }
  }, [visible, mounted])

  if (!mounted) return null

  return (
    <div
      role="dialog"
      aria-label={t("aria")}
      className={cn(
        embedded
          ? "pointer-events-auto px-3 pt-2"
          : "fixed inset-x-0 bottom-0 z-50 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom,0px))]",
        !forceDesktop && "lg:hidden",
        "transition-all duration-300 ease-out",
        animateIn ? "translate-y-0 opacity-100" : "translate-y-2 opacity-0",
      )}
    >
      <div
        className={cn(
          "flex items-center gap-3",
          embedded
            ? "bg-card/85 ring-foreground/[0.06] rounded-3xl px-3 py-2.5 shadow-[0_8px_30px_-10px_rgba(0,0,0,0.35)] ring-1 backdrop-blur-xl"
            : "border-border bg-background/95 rounded-xl border px-3.5 py-3 shadow-lg backdrop-blur-sm",
        )}
      >
        <div className="bg-primary/10 dark:bg-primary/15 flex size-9 shrink-0 items-center justify-center rounded-lg">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={brand.markSrc} alt="" width={20} height={20} className="size-5" />
        </div>

        <div className="min-w-0 flex-1">
          <p className="text-[13px] leading-tight font-semibold">{t("title")}</p>
          <p className="text-muted-foreground text-[11px] leading-tight">{t("subtitle")}</p>
        </div>

        {hasNativePrompt ? (
          <button
            onClick={onInstall}
            className="bg-primary text-primary-foreground flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-opacity active:opacity-80"
          >
            <DownloadIcon className="size-3.5" />
            {t("install")}
          </button>
        ) : (
          <Link
            href="/app"
            onClick={onDismiss}
            className="bg-primary text-primary-foreground flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-opacity active:opacity-80"
          >
            {t("install")}
          </Link>
        )}

        <button
          onClick={onDismiss}
          className="text-muted-foreground/60 hover:text-muted-foreground -mr-1 shrink-0 rounded-full p-1 transition-colors"
          aria-label={t("dismiss")}
        >
          <XIcon className="size-3.5" />
        </button>
      </div>
    </div>
  )
}
