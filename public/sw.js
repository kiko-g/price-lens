/// <reference lib="webworker" />

// Cache only the self-contained reader. Next documents, RSC payloads and API
// responses can include session data even when their URL looks public.
const CACHE = "lince-offline-v2"
const READER = "/offline.html"
const ASSETS = [
  READER,
  "/offline-reader.js",
  "/offline-store.js",
  "/offline-reader.css",
  "/icons/android-chrome-192x192.png",
]
const LEGACY = ["static-v1", "runtime-v1", "images-v1"]

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE)
      await cache.addAll(ASSETS.map((url) => new Request(url, { cache: "reload", credentials: "omit" })))
      await self.skipWaiting()
    })(),
  )
})

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys()
      await Promise.all(
        keys
          .filter((key) => key !== CACHE && (key.startsWith("lince-offline-") || LEGACY.includes(key)))
          .map((key) => caches.delete(key)),
      )
      await self.clients.claim()
    })(),
  )
})

async function readAsset(path) {
  const cache = await caches.open(CACHE)
  return (await cache.match(path)) || fetch(path)
}

async function navigate(request) {
  // Fetch the requested page once. Give a stalled connection a deadline so a
  // shopper can still read the prices already stored on this device.
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 8000)
  try {
    const response = await fetch(request, { signal: controller.signal })
    if (response.status < 500) return response
    return await readAsset(READER)
  } catch {
    return readAsset(READER)
  } finally {
    clearTimeout(timer)
  }
}

self.addEventListener("fetch", (event) => {
  const { request } = event
  const url = new URL(request.url)
  if (url.origin !== self.location.origin || request.method !== "GET") return

  if (ASSETS.includes(url.pathname) || (url.pathname === "/offline" && request.mode === "navigate")) {
    event.respondWith(readAsset(url.pathname === "/offline" ? READER : url.pathname))
    return
  }
  if (request.mode !== "navigate" || /^\/(api|auth|_next)(\/|$)/.test(url.pathname)) return
  event.respondWith(navigate(request))
})
