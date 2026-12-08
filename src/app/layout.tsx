import type { Metadata, Viewport } from "next"

import "./globals.css"
import React from "react"
import { GeistSans } from "geist/font/sans"
import { NextIntlClientProvider } from "next-intl"
import { getLocale, getMessages } from "next-intl/server"
import { cookies } from "next/headers"
import { cn } from "@/lib/utils"
import { siteConfig } from "@/lib/config"
import { isLocale, toLocaleTag, toOpenGraphLocale } from "@/i18n/config"
import { getBrand } from "@/lib/brand/server"
import { getBrandMarkUrl, getBrandText } from "@/lib/brand/brand"
import { BrandProvider } from "@/contexts/BrandContext"

import { Providers } from "./providers"
import { Analytics } from "@/components/layout/Analytics"
import { Toaster } from "@/components/ui/sonner"
import { MainLayout } from "@/components/layout/MainLayout"
import { APP_SIDEBAR_COOKIE } from "@/lib/app-shell"
import { DARK_CHROME_COLOR, LIGHT_CHROME_COLOR } from "@/lib/theme-chrome"
import { ServiceWorkerRegistration } from "@/components/pwa/ServiceWorkerRegistration"
import { PWAInstallPrompt } from "@/components/pwa/PWAInstallPrompt"

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: LIGHT_CHROME_COLOR },
    { media: "(prefers-color-scheme: dark)", color: DARK_CHROME_COLOR },
  ],
}

export async function generateMetadata(): Promise<Metadata> {
  const [locale, brand] = await Promise.all([getLocale(), getBrand()])
  const description = getBrandText(brand.metaDescription, locale)
  const name = brand.displayName

  return {
    title: {
      default: name,
      template: `%s | ${name}`,
    },
    metadataBase: new URL(siteConfig.url),
    description,
    keywords: [
      "Price Tracking",
      "Supermarket Prices",
      "Portugal",
      "Continente",
      "Pingo Doce",
      "Auchan",
      "Price Comparison",
      "Grocery",
      "Inflation",
    ],
    authors: [
      {
        name: siteConfig.author,
        url: siteConfig.links.website,
      },
    ],
    creator: siteConfig.author,
    appleWebApp: {
      capable: true,
      statusBarStyle: "black-translucent",
      title: name,
    },
    formatDetection: {
      telephone: false,
    },
    openGraph: {
      type: "website",
      locale: toOpenGraphLocale(isLocale(locale) ? locale : "pt"),
      url: siteConfig.url,
      title: name,
      description,
      siteName: name,
      images: [
        {
          url: siteConfig.ogImage,
          width: 1200,
          height: 628,
          alt: name,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: name,
      description,
      images: [siteConfig.ogImage],
      creator: siteConfig.socialhandle,
    },
    icons: {
      icon: [
        { url: getBrandMarkUrl(brand, { tile: true }), type: "image/svg+xml" },
        { url: getBrandMarkUrl(brand, { format: "png", size: 16, tile: true }), sizes: "16x16", type: "image/png" },
        { url: getBrandMarkUrl(brand, { format: "png", size: 32, tile: true }), sizes: "32x32", type: "image/png" },
      ],
      apple: [
        { url: getBrandMarkUrl(brand, { format: "png", size: 180, tile: true }), sizes: "180x180", type: "image/png" },
      ],
      other: [
        { url: getBrandMarkUrl(brand, { format: "png", size: 192, tile: true }), sizes: "192x192", type: "image/png" },
        { url: getBrandMarkUrl(brand, { format: "png", size: 512, tile: true }), sizes: "512x512", type: "image/png" },
      ],
    },
    manifest: "/site.webmanifest",
  }
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  const [locale, messages, brand, cookieStore] = await Promise.all([getLocale(), getMessages(), getBrand(), cookies()])
  const sidebarDefaultCollapsed = cookieStore.get(APP_SIDEBAR_COOKIE)?.value === "1"
  const htmlLang = toLocaleTag(isLocale(locale) ? locale : "pt")

  return (
    <html lang={htmlLang} suppressHydrationWarning>
      <body className={cn(GeistSans.className, "bg-background text-foreground")}>
        <NextIntlClientProvider locale={locale} messages={messages}>
          <BrandProvider brand={brand}>
            <Providers>
              <Analytics />
              <ServiceWorkerRegistration />
              <PWAInstallPrompt />
              <MainLayout sidebarDefaultCollapsed={sidebarDefaultCollapsed}>{children}</MainLayout>
              <Toaster />
            </Providers>
          </BrandProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  )
}
