/**
 * Detect when the app runs inside a store shell (PWA standalone, TWA, or Capacitor),
 * not a regular mobile browser tab.
 */
export function isStandaloneDisplayMode(): boolean {
  if (typeof window === "undefined") return false
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as unknown as { standalone?: boolean }).standalone === true
  )
}

export function isCapacitorNative(): boolean {
  if (typeof window === "undefined") return false
  const cap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor
  return cap?.isNativePlatform?.() === true
}

/** True when install prompts and "add to home screen" CTAs should be hidden. */
export function isEmbeddedAppShell(): boolean {
  return isStandaloneDisplayMode() || isCapacitorNative()
}

/** iPhone or iPad Safari tab. WebKit may clear site storage after 7 days without a visit, unless installed. */
export function isIosBrowserTab(): boolean {
  if (typeof window === "undefined") return false
  const isIos =
    /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
  return isIos && !isEmbeddedAppShell()
}

/** Cookie persisting the desktop sidebar state ("1" = collapsed). Read on the server, written on the client. */
export const APP_SIDEBAR_COOKIE = "app_sidebar_collapsed"
