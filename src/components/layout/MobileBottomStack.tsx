"use client"

import { useEffect, useRef } from "react"
import { cn } from "@/lib/utils"
import { useScrollDirection } from "@/hooks/useScrollDirection"
import { usePWAInstall } from "@/hooks/usePWAInstall"
import { PWAInstallBanner } from "@/components/pwa/PWAInstallBanner"
import { PWAInstallFAB } from "@/components/pwa/PWAInstallFAB"
import { BottomNav } from "./BottomNav"

const STACK_VAR = "--mobile-bottom-stack"

/**
 * Phone chrome, top to bottom: install prompt, tab bar, home-indicator inset.
 * The stack owns the safe area, so the banner sits on the tab bar instead of in
 * the rounded corners. Scrolling down collapses the tab bar; the banner stays,
 * still clear of the home indicator. With nothing else showing, the bar slides away.
 */
export function MobileBottomStack() {
  const stackRef = useRef<HTMLDivElement>(null)
  const navRef = useRef<HTMLDivElement>(null)
  const navCollapsedRef = useRef(false)
  const scrollDirection = useScrollDirection({ threshold: 20, minScrollY: 100 })
  const navHidden = scrollDirection === "down"
  const {
    installed,
    showBanner,
    showFAB,
    hasNativePrompt,
    debugMode,
    triggerInstall,
    dismiss,
    dismissFAB,
    openBannerFromFAB,
  } = usePWAInstall()

  useEffect(() => {
    const el = stackRef.current
    const root = document.documentElement
    if (!el) return

    let reserved = 0
    const publish = () => {
      const navHeight = navRef.current?.scrollHeight ?? 0
      const current = el.offsetHeight
      const expanded = navCollapsedRef.current ? current + navHeight : current
      if (expanded > reserved) reserved = expanded
      if (reserved === 0) {
        root.style.removeProperty(STACK_VAR)
        return
      }
      // Keep the roomy gap we already reserve, and grow it while the banner is stacked.
      root.style.setProperty(STACK_VAR, `max(${reserved + 20}px, calc(8rem + env(safe-area-inset-bottom, 0px)))`)
    }

    publish()
    const observer = new ResizeObserver(publish)
    observer.observe(el)
    return () => {
      observer.disconnect()
      root.style.removeProperty(STACK_VAR)
    }
  }, [])

  const bannerVisible = !installed && showBanner
  const fabVisible = !installed && showFAB && !showBanner
  const navCollapsed = navHidden
  navCollapsedRef.current = navCollapsed

  return (
    <div
      ref={stackRef}
      className={cn(
        "bg-background border-border/40 fixed inset-x-0 bottom-0 z-50 border-t shadow-[0_-8px_30px_-12px_rgba(0,0,0,0.08)] transition-transform duration-300 ease-out dark:shadow-[0_-8px_30px_-12px_rgba(0,0,0,0.45)]",
        "pb-[env(safe-area-inset-bottom,0px)]",
        !debugMode && "lg:hidden",
        navCollapsed && !bannerVisible && !fabVisible && "translate-y-full",
      )}
    >
      <PWAInstallFAB
        embedded
        visible={fabVisible}
        forceDesktop={debugMode}
        onClick={openBannerFromFAB}
        onDismiss={dismissFAB}
      />
      <PWAInstallBanner
        embedded
        visible={bannerVisible}
        forceDesktop={debugMode}
        onInstall={triggerInstall}
        onDismiss={dismiss}
        hasNativePrompt={hasNativePrompt}
      />
      <div
        className={cn(
          "grid transition-[grid-template-rows] duration-300 ease-out",
          navCollapsed ? "grid-rows-[0fr]" : "grid-rows-[1fr]",
          debugMode && "lg:hidden",
        )}
      >
        <div ref={navRef} className="overflow-hidden">
          <BottomNav />
        </div>
      </div>
    </div>
  )
}
