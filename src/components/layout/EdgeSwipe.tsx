"use client"

import { useEffect, useRef, useState } from "react"
import { usePathname, useRouter } from "next/navigation"

import { isEmbeddedAppShell } from "@/lib/app-shell"
import { isRootTab } from "@/lib/navigation/model"
import { sideMenuWidth } from "@/lib/pwa/edge-swipe"
import {
  SHELL_RELEASE_MS,
  isShellLocked,
  isShellSettling,
  lockShell,
  paintMenu,
  paintShell,
  prefersReducedMotion,
  revealMenuLayer,
  settleShell,
  unlockShell,
} from "@/lib/pwa/shell-motion"
import { useEdgeSwipe, type EdgeSwipeSession } from "@/hooks/useEdgeSwipe"
import { useMediaQuery } from "@/hooks/useMediaQuery"
import { useNavigationSheet } from "@/contexts/NavigationSheetContext"

const BACK_FALLBACK_MS = 1200

/**
 * Standalone PWAs get no Safari edge swipe. On a main tab the swipe reveals the side menu,
 * like ChatGPT; anywhere else it goes back, like a pushed iOS screen.
 */
export function EdgeSwipe() {
  const router = useRouter()
  const pathname = usePathname()
  const { isOpen, setOpen } = useNavigationSheet()
  const hasSideMenu = useMediaQuery("(max-width: 1023px)")
  const [standalone, setStandalone] = useState(false)
  const isOpenRef = useRef(isOpen)

  useEffect(() => {
    isOpenRef.current = isOpen
  }, [isOpen])

  useEffect(() => {
    setStandalone(isEmbeddedAppShell())
  }, [])

  // A committed back swipe leaves the shell slid off screen until the previous page renders.
  useEffect(() => {
    if (!isOpenRef.current && !isShellSettling()) unlockShell()
  }, [pathname])

  useEdgeSwipe(standalone, (): EdgeSwipeSession | null => {
    if (isOpen || document.body.classList.contains("drawer-open")) return null

    if (hasSideMenu && isRootTab(pathname)) {
      const width = sideMenuWidth(window.innerWidth)
      return {
        width,
        begin: () => {
          lockShell()
          revealMenuLayer(true)
        },
        paint: (x) => paintMenu(x, width, false),
        commit: () => setOpen(true),
        cancel: () => {
          paintMenu(0, width, true)
          settleShell(() => revealMenuLayer(false))
        },
      }
    }

    if (window.history.length <= 1) return null
    const width = window.innerWidth
    return {
      width,
      begin: lockShell,
      paint: (x) => paintShell(x, false),
      commit: () => {
        paintShell(width, true)
        const delay = prefersReducedMotion() ? 0 : SHELL_RELEASE_MS / 2
        window.setTimeout(() => router.back(), delay)
        window.setTimeout(() => {
          if (isShellLocked()) settleShell()
        }, delay + BACK_FALLBACK_MS)
      },
      cancel: () => settleShell(),
    }
  })

  return null
}
