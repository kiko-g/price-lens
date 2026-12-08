/** Left-edge zone, in CSS pixels, that starts an iOS-style back swipe. */
export const EDGE_SWIPE_ZONE_PX = 24

/** Fraction of the viewport width that commits a back navigation. */
export const EDGE_SWIPE_COMMIT_RATIO = 0.33

/** Horizontal speed, in px/ms, that commits even a short swipe. */
export const EDGE_SWIPE_COMMIT_VELOCITY = 0.45

const LOCK_PX = 8

/**
 * `null` while the finger hasn't moved enough to tell a swipe from a tap.
 * `true` once the gesture is clearly rightward and more horizontal than vertical.
 */
export function claimHorizontalEdgeSwipe(dx: number, dy: number): boolean | null {
  if (Math.abs(dx) < LOCK_PX && Math.abs(dy) < LOCK_PX) return null
  if (dx <= 0) return false
  return Math.abs(dx) > Math.abs(dy)
}

export function shouldCommitEdgeSwipe(offsetX: number, width: number, elapsedMs: number): boolean {
  if (offsetX <= 0 || width <= 0) return false
  const velocity = offsetX / Math.max(elapsedMs, 1)
  return offsetX >= width * EDGE_SWIPE_COMMIT_RATIO || velocity >= EDGE_SWIPE_COMMIT_VELOCITY
}
