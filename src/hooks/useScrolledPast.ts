"use client"

import { useEffect, useState } from "react"

/** True once the window has scrolled past `offsetPx`. Starts false so server and client match. */
export function useScrolledPast(offsetPx: number): boolean {
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    let frame = 0
    const update = () => {
      frame = 0
      setScrolled(window.scrollY > offsetPx)
    }
    const onScroll = () => {
      if (frame === 0) frame = requestAnimationFrame(update)
    }
    update()
    window.addEventListener("scroll", onScroll, { passive: true })
    return () => {
      window.removeEventListener("scroll", onScroll)
      if (frame !== 0) cancelAnimationFrame(frame)
    }
  }, [offsetPx])

  return scrolled
}
