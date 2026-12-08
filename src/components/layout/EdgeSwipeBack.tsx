"use client"

import { useEffect } from "react"
import { usePathname, useRouter } from "next/navigation"

import { isEmbeddedAppShell } from "@/lib/app-shell"
import { EDGE_SWIPE_ZONE_PX, claimHorizontalEdgeSwipe, shouldCommitEdgeSwipe } from "@/lib/pwa/edge-swipe"

const SHELL_SELECTOR = "[data-app-shell]"
const RELEASE_MS = 320
const RELEASE_CURVE = "cubic-bezier(0.32, 0.72, 0, 1)"

function shellElement(): HTMLElement | null {
  return document.querySelector(SHELL_SELECTOR)
}

function prefersReducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches
}

/**
 * Standalone PWAs do not get Safari's interactive edge-swipe back.
 * Tracks the finger 1:1 on the app shell, then either goes back or snaps home.
 * The listener is non-passive only after a touch starts in the left edge.
 */
export function EdgeSwipeBack() {
  const router = useRouter()
  const pathname = usePathname()

  useEffect(() => {
    const shell = shellElement()
    if (!shell) return
    shell.style.transition = "none"
    shell.style.transform = ""
  }, [pathname])

  useEffect(() => {
    if (!isEmbeddedAppShell()) return

    let startX = 0
    let startY = 0
    let startT = 0
    let offsetX = 0
    let tracking = false
    let claimed: boolean | null = null
    const timers: number[] = []

    const paint = (x: number, animate: boolean) => {
      const shell = shellElement()
      if (!shell) return
      const motion = animate && !prefersReducedMotion()
      shell.style.transition = motion ? `transform ${RELEASE_MS}ms ${RELEASE_CURVE}` : "none"
      shell.style.transform = x > 0 ? `translate3d(${x}px,0,0)` : ""
    }

    const detachMove = () => {
      window.removeEventListener("touchmove", onMove)
      window.removeEventListener("touchend", onEnd)
      window.removeEventListener("touchcancel", onEnd)
    }

    const finish = () => {
      detachMove()
      tracking = false
      claimed = null
      offsetX = 0
    }

    const onMove = (event: TouchEvent) => {
      if (!tracking) return
      const touch = event.touches[0]
      if (!touch) return
      const dx = touch.clientX - startX
      const dy = touch.clientY - startY

      if (claimed === null) {
        claimed = claimHorizontalEdgeSwipe(dx, dy)
        if (claimed === null) return
        if (!claimed) {
          finish()
          return
        }
      }

      const width = window.innerWidth
      offsetX = Math.max(0, Math.min(dx, width))
      paint(offsetX, false)
      if (event.cancelable) event.preventDefault()
    }

    const onEnd = () => {
      if (!tracking || !claimed) {
        finish()
        return
      }
      const width = window.innerWidth
      const elapsed = performance.now() - startT
      const commit = shouldCommitEdgeSwipe(offsetX, width, elapsed)
      if (commit) {
        paint(width, true)
        const delay = prefersReducedMotion() ? 0 : 180
        timers.push(window.setTimeout(() => router.back(), delay))
        timers.push(
          window.setTimeout(() => {
            const shell = shellElement()
            if (shell?.style.transform) paint(0, true)
          }, delay + 1200),
        )
      } else {
        paint(0, true)
      }
      finish()
    }

    const onStart = (event: TouchEvent) => {
      if (tracking || event.touches.length !== 1) return
      if (document.body.classList.contains("drawer-open")) return
      if (window.history.length <= 1) return
      const touch = event.touches[0]
      if (!touch || touch.clientX > EDGE_SWIPE_ZONE_PX) return
      const target = event.target
      if (target instanceof Element && target.closest("input, textarea, select, [contenteditable='true']")) return

      startX = touch.clientX
      startY = touch.clientY
      startT = performance.now()
      offsetX = 0
      claimed = null
      tracking = true
      window.addEventListener("touchmove", onMove, { passive: false })
      window.addEventListener("touchend", onEnd)
      window.addEventListener("touchcancel", onEnd)
    }

    window.addEventListener("touchstart", onStart, { passive: true })
    return () => {
      timers.forEach((id) => window.clearTimeout(id))
      window.removeEventListener("touchstart", onStart)
      detachMove()
      const shell = shellElement()
      if (shell) {
        shell.style.transform = ""
        shell.style.transition = ""
      }
    }
  }, [router])

  return null
}
