const SCRIPT_SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
const TOKEN_TIMEOUT_MS = 30_000

type TurnstileRenderOptions = {
  sitekey: string
  appearance: "always" | "execute" | "interaction-only"
  callback: (token: string) => void
  "error-callback": (code: string) => void
  "timeout-callback": () => void
}

type TurnstileApi = {
  render: (container: HTMLElement, options: TurnstileRenderOptions) => string
  remove: (widgetId: string) => void
}

declare global {
  interface Window {
    turnstile?: TurnstileApi
  }
}

let scriptPromise: Promise<TurnstileApi> | null = null

function loadTurnstile(): Promise<TurnstileApi> {
  if (window.turnstile) return Promise.resolve(window.turnstile)
  if (scriptPromise) return scriptPromise

  scriptPromise = new Promise<TurnstileApi>((resolve, reject) => {
    const script = document.createElement("script")
    script.src = SCRIPT_SRC
    script.async = true
    script.onload = () => (window.turnstile ? resolve(window.turnstile) : reject(new Error("Turnstile did not load")))
    script.onerror = () => reject(new Error("Turnstile script failed to load"))
    document.head.appendChild(script)
  }).catch((error) => {
    scriptPromise = null
    throw error
  })
  return scriptPromise
}

/**
 * Captcha token for Supabase anonymous sign-ins, or `undefined` when no site key is
 * configured (Supabase only demands a token once captcha protection is enabled there).
 * The widget stays invisible unless Cloudflare needs the visitor to interact.
 */
export async function getTurnstileToken(
  siteKey: string | undefined = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY,
): Promise<string | undefined> {
  if (!siteKey) return undefined

  const api = await loadTurnstile()
  const container = document.createElement("div")
  container.className = "fixed bottom-28 left-1/2 z-[100] -translate-x-1/2"
  document.body.appendChild(container)

  return new Promise<string>((resolve, reject) => {
    let widgetId: string | null = null
    const finish = (settle: () => void) => {
      clearTimeout(timer)
      if (widgetId) api.remove(widgetId)
      container.remove()
      settle()
    }
    const timer = setTimeout(() => finish(() => reject(new Error("Turnstile timed out"))), TOKEN_TIMEOUT_MS)

    widgetId = api.render(container, {
      sitekey: siteKey,
      appearance: "interaction-only",
      callback: (token) => finish(() => resolve(token)),
      "error-callback": (code) => finish(() => reject(new Error(`Turnstile error ${code}`))),
      "timeout-callback": () => finish(() => reject(new Error("Turnstile challenge expired"))),
    })
  })
}
