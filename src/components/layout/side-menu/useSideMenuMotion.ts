"use client"

import { useEffect, useRef, type RefObject } from "react"

import { claimHorizontalSwipe, shouldCloseSideMenu } from "@/lib/pwa/edge-swipe"
import { isShellLocked, lockShell, paintMenu, revealMenuLayer, settleShell, shellElement } from "@/lib/pwa/shell-motion"

/**
 * Opens and closes the push-reveal menu when `isOpen` changes, and lets the user drag
 * the open menu (or the dimmed page) back to the left to close it.
 */
export function useSideMenuMotion(
  isOpen: boolean,
  setOpen: (open: boolean) => void,
  panelRef: RefObject<HTMLElement | null>,
  scrimRef: RefObject<HTMLElement | null>,
) {
  const wasOpen = useRef(false)
  const restoreFocus = useRef<HTMLElement | null>(null)

  useEffect(() => {
    const panel = panelRef.current
    const shell = shellElement()
    if (!panel) return
    const width = panel.offsetWidth

    if (isOpen) {
      wasOpen.current = true
      restoreFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
      if (!isShellLocked()) {
        lockShell()
        revealMenuLayer(true)
        paintMenu(0, width, false)
      }
      const frame = requestAnimationFrame(() => {
        paintMenu(width, width, true)
        panel.focus({ preventScroll: true })
      })
      if (shell) shell.inert = true
      return () => cancelAnimationFrame(frame)
    }

    if (!wasOpen.current) return
    wasOpen.current = false
    if (shell) shell.inert = false
    paintMenu(0, width, true)
    settleShell(() => revealMenuLayer(false))
    restoreFocus.current?.focus({ preventScroll: true })
  }, [isOpen, panelRef])

  useEffect(() => {
    if (!isOpen) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false)
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [isOpen, setOpen])

  useEffect(() => {
    const panel = panelRef.current
    const scrim = scrimRef.current
    if (!isOpen || !panel || !scrim) return

    let startX = 0
    let startY = 0
    let startT = 0
    let dragLeft = 0
    let claimed: boolean | null = null
    let tracking = false

    const onStart = (event: TouchEvent) => {
      const touch = event.touches[0]
      if (event.touches.length !== 1 || !touch) return
      startX = touch.clientX
      startY = touch.clientY
      startT = performance.now()
      dragLeft = 0
      claimed = null
      tracking = true
    }

    const onMove = (event: TouchEvent) => {
      const touch = event.touches[0]
      if (!tracking || !touch) return
      const dx = touch.clientX - startX
      if (claimed === null) {
        claimed = claimHorizontalSwipe(dx, touch.clientY - startY, "left")
        if (claimed === null) return
        if (!claimed) {
          tracking = false
          return
        }
      }
      const width = panel.offsetWidth
      dragLeft = Math.max(0, Math.min(-dx, width))
      paintMenu(width - dragLeft, width, false)
      if (event.cancelable) event.preventDefault()
    }

    const onEnd = () => {
      if (tracking && claimed) {
        const width = panel.offsetWidth
        if (shouldCloseSideMenu(dragLeft, width, performance.now() - startT)) setOpen(false)
        else paintMenu(width, width, true)
      }
      tracking = false
      claimed = null
    }

    const targets = [panel, scrim]
    for (const target of targets) {
      target.addEventListener("touchstart", onStart, { passive: true })
      target.addEventListener("touchmove", onMove, { passive: false })
      target.addEventListener("touchend", onEnd)
      target.addEventListener("touchcancel", onEnd)
    }
    return () => {
      for (const target of targets) {
        target.removeEventListener("touchstart", onStart)
        target.removeEventListener("touchmove", onMove)
        target.removeEventListener("touchend", onEnd)
        target.removeEventListener("touchcancel", onEnd)
      }
    }
  }, [isOpen, panelRef, scrimRef, setOpen])
}
