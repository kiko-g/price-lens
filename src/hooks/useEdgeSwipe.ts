"use client"

import { useEffect, useRef } from "react"

import { EDGE_SWIPE_ZONE_PX, claimHorizontalSwipe, shouldCommitEdgeSwipe } from "@/lib/pwa/edge-swipe"

/** What a claimed left-edge swipe drives. `width` is the distance that means "fully open". */
export type EdgeSwipeSession = {
  width: number
  begin: () => void
  paint: (offsetX: number) => void
  commit: () => void
  cancel: () => void
}

/**
 * Tracks a rightward swipe that starts in the left edge, 1:1 with the finger.
 * `startSession` runs on touchstart and returns null when the swipe should be ignored.
 * touchmove is non-passive only while a swipe is being tracked.
 */
export function useEdgeSwipe(enabled: boolean, startSession: () => EdgeSwipeSession | null) {
  const startRef = useRef(startSession)

  useEffect(() => {
    startRef.current = startSession
  })

  useEffect(() => {
    if (!enabled) return

    let session: EdgeSwipeSession | null = null
    let claimed: boolean | null = null
    let startX = 0
    let startY = 0
    let startT = 0
    let offsetX = 0

    const detach = () => {
      window.removeEventListener("touchmove", onMove)
      window.removeEventListener("touchend", onEnd)
      window.removeEventListener("touchcancel", onEnd)
    }

    const reset = () => {
      detach()
      session = null
      claimed = null
      offsetX = 0
    }

    const onMove = (event: TouchEvent) => {
      const touch = event.touches[0]
      if (!session || !touch) return
      const dx = touch.clientX - startX
      const dy = touch.clientY - startY

      if (claimed === null) {
        claimed = claimHorizontalSwipe(dx, dy, "right")
        if (claimed === null) return
        if (!claimed) {
          reset()
          return
        }
        session.begin()
      }

      offsetX = Math.max(0, Math.min(dx, session.width))
      session.paint(offsetX)
      if (event.cancelable) event.preventDefault()
    }

    const onEnd = () => {
      const active = session
      if (active && claimed) {
        const elapsed = performance.now() - startT
        if (shouldCommitEdgeSwipe(offsetX, active.width, elapsed)) active.commit()
        else active.cancel()
      }
      reset()
    }

    const onStart = (event: TouchEvent) => {
      if (session || event.touches.length !== 1) return
      const touch = event.touches[0]
      if (!touch || touch.clientX > EDGE_SWIPE_ZONE_PX) return
      const target = event.target
      if (target instanceof Element && target.closest("input, textarea, select, [contenteditable='true']")) return

      session = startRef.current()
      if (!session) return
      startX = touch.clientX
      startY = touch.clientY
      startT = performance.now()
      offsetX = 0
      claimed = null
      window.addEventListener("touchmove", onMove, { passive: false })
      window.addEventListener("touchend", onEnd)
      window.addEventListener("touchcancel", onEnd)
    }

    window.addEventListener("touchstart", onStart, { passive: true })
    return () => {
      window.removeEventListener("touchstart", onStart)
      if (session && claimed) session.cancel()
      reset()
    }
  }, [enabled])
}
