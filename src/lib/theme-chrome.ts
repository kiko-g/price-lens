/**
 * Browser chrome colors. Dark matches `.dark { --background: var(--base-1000) }`
 * (`oklch(0.11 0.022 268)`). Light matches the viewport `themeColor` for paper.
 */
export const DARK_CHROME_COLOR = "#02040c"
export const LIGHT_CHROME_COLOR = "#f6f3ee"

export function chromeColorForTheme(theme: string | undefined): string {
  return theme === "dark" ? DARK_CHROME_COLOR : LIGHT_CHROME_COLOR
}
