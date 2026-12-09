/**
 * Imperative motion for the app shell, so gestures paint at 60fps without React renders.
 *
 * A transformed element becomes the containing block for its `position: fixed` children.
 * While the shell slides, it is pinned to the viewport and scrolled internally, so the
 * sticky header keeps working. Fixed children then scroll with that internal offset, so
 * bottom-anchored chrome is shifted back down by the same amount. Pinning it as `fixed`
 * also keeps the slid-out shell from widening the layout viewport on mobile browsers.
 */

export const SHELL_SELECTOR = "[data-app-shell]"
/** Bottom-anchored fixed chrome inside the shell, pinned back to the viewport while locked. */
export const SHELL_FIXED_BOTTOM_ATTR = "data-shell-fixed-bottom"
export const SIDE_MENU_PANEL_ID = "side-menu-panel"
export const SIDE_MENU_SCRIM_ID = "side-menu-scrim"

export const SHELL_RELEASE_MS = 320
const RELEASE_CURVE = "cubic-bezier(0.32, 0.72, 0, 1)"
const PANEL_PARALLAX = 0.25
const SCRIM_MAX_OPACITY = 0.45

type LockState = { scrollY: number; href: string }
let lock: LockState | null = null
let settleTimer: number | null = null

export function shellElement(): HTMLElement | null {
  return document.querySelector(SHELL_SELECTOR)
}

export function prefersReducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches
}

function transition(animate: boolean): string {
  return animate && !prefersReducedMotion() ? `${SHELL_RELEASE_MS}ms ${RELEASE_CURVE}` : "0ms"
}

function clearSettleTimer() {
  if (settleTimer !== null) {
    window.clearTimeout(settleTimer)
    settleTimer = null
  }
}

export function isShellLocked(): boolean {
  return lock !== null
}

export function isShellSettling(): boolean {
  return settleTimer !== null
}

export function lockShell(): void {
  clearSettleTimer()
  if (lock) return
  const shell = shellElement()
  if (!shell) return
  lock = { scrollY: window.scrollY, href: window.location.href }
  Object.assign(shell.style, {
    position: "fixed",
    inset: "0",
    height: "100dvh",
    overflow: "hidden",
    zIndex: "1",
    backgroundColor: "var(--background)",
    willChange: "transform",
  })
  shell.scrollTop = lock.scrollY
  pinFixedChrome(shell, -shell.scrollTop)
}

function pinFixedChrome(shell: HTMLElement, bottomPx: number | null) {
  shell.querySelectorAll<HTMLElement>(`[${SHELL_FIXED_BOTTOM_ATTR}]`).forEach((el) => {
    el.style.bottom = bottomPx === null ? "" : `${bottomPx}px`
  })
}

/** Restores page scroll only if the user is still on the page that was locked. */
export function unlockShell(): void {
  clearSettleTimer()
  const shell = shellElement()
  const state = lock
  lock = null
  if (!shell || !state) return
  pinFixedChrome(shell, null)
  Object.assign(shell.style, {
    position: "",
    inset: "",
    height: "",
    overflow: "",
    zIndex: "",
    backgroundColor: "",
    willChange: "",
    transform: "",
    transition: "",
    boxShadow: "",
  })
  if (window.location.href === state.href) window.scrollTo(0, state.scrollY)
}

export function paintShell(offsetX: number, animate: boolean): void {
  const shell = shellElement()
  if (!shell) return
  shell.style.transition = `transform ${transition(animate)}, box-shadow ${transition(animate)}`
  shell.style.transform = offsetX > 0 ? `translate3d(${offsetX}px,0,0)` : ""
  shell.style.boxShadow = offsetX > 0 ? "-12px 0 40px -12px rgba(0,0,0,0.45)" : ""
}

/** Slides the shell back, then unlocks it once the animation has finished. */
export function settleShell(after?: () => void): void {
  paintShell(0, true)
  clearSettleTimer()
  const delay = prefersReducedMotion() ? 0 : SHELL_RELEASE_MS
  settleTimer = window.setTimeout(() => {
    settleTimer = null
    unlockShell()
    after?.()
  }, delay)
}

function menuElements() {
  return {
    panel: document.getElementById(SIDE_MENU_PANEL_ID),
    scrim: document.getElementById(SIDE_MENU_SCRIM_ID),
  }
}

export function revealMenuLayer(visible: boolean): void {
  const { panel, scrim } = menuElements()
  panel?.toggleAttribute("data-revealed", visible)
  scrim?.toggleAttribute("data-revealed", visible)
}

/** `offsetX` runs from 0 (closed) to `width` (open). The panel trails the shell slightly. */
export function paintMenu(offsetX: number, width: number, animate: boolean): void {
  const progress = width > 0 ? Math.min(Math.max(offsetX / width, 0), 1) : 0
  paintShell(offsetX, animate)
  const { panel, scrim } = menuElements()
  const timing = transition(animate)
  if (panel) {
    panel.style.transition = `transform ${timing}`
    panel.style.transform = `translate3d(${-(1 - progress) * width * PANEL_PARALLAX}px,0,0)`
  }
  if (scrim) {
    // Clipped rather than translated: overflowing the viewport makes mobile browsers zoom out.
    scrim.style.transition = `clip-path ${timing}, opacity ${timing}`
    scrim.style.clipPath = `inset(0 0 0 ${offsetX}px)`
    scrim.style.opacity = String(progress * SCRIM_MAX_OPACITY)
  }
}
