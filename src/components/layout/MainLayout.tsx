"use client"

import { usePathname } from "next/navigation"
import { Suspense } from "react"
import { OfflineNotice } from "@/components/pwa/OfflineNotice"
import { Header } from "./Header"
import { AppSidebar } from "./AppSidebar"
import { MobileBottomStack } from "./MobileBottomStack"
import { PWAInstallPrompt } from "@/components/pwa/PWAInstallPrompt"
import { NavigationSheetProvider } from "@/contexts/NavigationSheetContext"
import { ControlledFooter } from "./ControlledFooter"
import { EdgeSwipe } from "./EdgeSwipe"
import { ScrollToTop } from "./ScrollToTop"
import { WelcomeToast } from "./WelcomeToast"
import { SideMenu } from "./side-menu/SideMenu"

type MainLayoutProps = {
  children: React.ReactNode
  /** Persisted desktop sidebar state, read from the cookie in the root layout. */
  sidebarDefaultCollapsed?: boolean
}

/**
 * App shell: desktop (lg+) gets a sticky sidebar + slim header; mobile keeps the header,
 * bottom nav and the side menu, which sits outside the shell so the shell can slide over it.
 * Admin routes render their own shell.
 */
export function MainLayout({ children, sidebarDefaultCollapsed = false }: MainLayoutProps) {
  const pathname = usePathname()
  const isAdmin = pathname.startsWith("/admin")

  if (isAdmin)
    return (
      <>
        <PWAInstallPrompt />
        {children}
      </>
    )

  return (
    <NavigationSheetProvider>
      <EdgeSwipe />
      <SideMenu />
      <div data-app-shell className="flex min-h-dvh w-full">
        <ScrollToTop />
        <Suspense>
          <WelcomeToast />
        </Suspense>
        <AppSidebar defaultCollapsed={sidebarDefaultCollapsed} />
        <div className="flex min-h-dvh min-w-0 flex-1 flex-col">
          <Header />
          <OfflineNotice />
          <div className="flex flex-1 flex-col pb-[var(--mobile-bottom-stack,calc(8rem+env(safe-area-inset-bottom,0px)))] lg:pb-0">
            {children}
          </div>
          <ControlledFooter />
        </div>
        <MobileBottomStack />
      </div>
    </NavigationSheetProvider>
  )
}
