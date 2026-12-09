/** Left-edge zone, in CSS pixels, that starts an iOS-style back swipe. */
export const EDGE_SWIPE_ZONE_PX = 24

/** Fraction of the viewport width that commits a back navigation. */
export const EDGE_SWIPE_COMMIT_RATIO = 0.33

/** Horizontal speed, in px/ms, that commits even a short swipe. */
export const EDGE_SWIPE_COMMIT_VELOCITY = 0.45

/** Fraction of the open menu's width the user must drag back to close it. */
export const SIDE_MENU_CLOSE_RATIO = 0.3

/** Open menu width: 85% of a phone, capped for small tablets. */
export const SIDE_MENU_MAX_WIDTH_PX = 340
export const SIDE_MENU_VIEWPORT_RATIO = 0.85

const LOCK_PX = 8

/**
 * `null` while the finger hasn't moved enough to tell a swipe from a tap.
 * `true` once the gesture is clearly in `direction` and more horizontal than vertical.
 */
export function claimHorizontalSwipe(dx: number, dy: number, direction: "left" | "right"): boolean | null {
  if (Math.abs(dx) < LOCK_PX && Math.abs(dy) < LOCK_PX) return null
  if (direction === "right" ? dx <= 0 : dx >= 0) return false
  return Math.abs(dx) > Math.abs(dy)
}

export function claimHorizontalEdgeSwipe(dx: number, dy: number): boolean | null {
  return claimHorizontalSwipe(dx, dy, "right")
}

export function shouldCommitEdgeSwipe(offsetX: number, width: number, elapsedMs: number): boolean {
  if (offsetX <= 0 || width <= 0) return false
  const velocity = offsetX / Math.max(elapsedMs, 1)
  return offsetX >= width * EDGE_SWIPE_COMMIT_RATIO || velocity >= EDGE_SWIPE_COMMIT_VELOCITY
}

export function shouldCloseSideMenu(dragLeftPx: number, menuWidth: number, elapsedMs: number): boolean {
  if (dragLeftPx <= 0 || menuWidth <= 0) return false
  const velocity = dragLeftPx / Math.max(elapsedMs, 1)
  return dragLeftPx >= menuWidth * SIDE_MENU_CLOSE_RATIO || velocity >= EDGE_SWIPE_COMMIT_VELOCITY
}

export function sideMenuWidth(viewportWidth: number): number {
  return Math.min(viewportWidth * SIDE_MENU_VIEWPORT_RATIO, SIDE_MENU_MAX_WIDTH_PX)
}
