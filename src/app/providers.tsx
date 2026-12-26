"use client"

import { createContext, useEffect, useRef } from "react"
import { usePathname } from "next/navigation"
import { ThemeProvider, useTheme } from "next-themes"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { UserProvider } from "@/contexts/UserContext"
import { FooterProvider } from "@/contexts/FooterContext"
import { FavoritesDeviceSync } from "@/components/favorites/FavoritesDeviceSync"
import { chromeColorForTheme } from "@/lib/theme-chrome"

function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 1000 * 60 * 5, // 5 minutes
        refetchOnWindowFocus: false,
        refetchOnReconnect: true,
      },
    },
  })
}

let browserQueryClient: QueryClient | undefined = undefined

function getQueryClient() {
  if (typeof window === "undefined") {
    // Server: always make a new query client
    return makeQueryClient()
  } else {
    // Browser: make a new query client if we don't already have one
    if (!browserQueryClient) browserQueryClient = makeQueryClient()
    return browserQueryClient
  }
}

function usePrevious<T>(value: T) {
  const ref = useRef<T>(value)

  useEffect(() => {
    ref.current = value
  }, [value])

  return ref.current
}

function ThemeChrome() {
  const { resolvedTheme } = useTheme()

  useEffect(() => {
    if (!resolvedTheme) return
    const computed = getComputedStyle(document.body).backgroundColor
    const match = computed.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/)
    const color = match
      ? `#${[match[1], match[2], match[3]].map((channel) => Number(channel).toString(16).padStart(2, "0")).join("")}`
      : chromeColorForTheme(resolvedTheme)
    document.querySelectorAll('meta[name="theme-color"]').forEach((meta) => {
      meta.setAttribute("content", color)
    })
  }, [resolvedTheme])

  return null
}

function ThemeWatcher() {
  const { resolvedTheme, setTheme } = useTheme()

  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)")

    function onMediaChange() {
      const systemTheme = media.matches ? "dark" : "light"
      if (resolvedTheme === systemTheme) {
        setTheme("system")
      }
    }

    onMediaChange()
    media.addEventListener("change", onMediaChange)

    return () => {
      media.removeEventListener("change", onMediaChange)
    }
  }, [resolvedTheme, setTheme])

  return null
}

export const AppContext = createContext<{ previousPathname?: string }>({})

export function Providers({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const previousPathname = usePrevious(pathname)
  const queryClient = getQueryClient()

  return (
    <AppContext.Provider value={{ previousPathname }}>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider attribute="class" disableTransitionOnChange>
          <UserProvider>
            <FooterProvider>
              <ThemeWatcher />
              <ThemeChrome />
              <FavoritesDeviceSync />
              {children}
            </FooterProvider>
          </UserProvider>
        </ThemeProvider>
      </QueryClientProvider>
    </AppContext.Provider>
  )
}
