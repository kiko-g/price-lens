"use client"

import { useTheme } from "next-themes"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"

import { useUser } from "@/hooks/useUser"
import { createClient } from "@/lib/supabase/client"
import { clearFavoritesMirror } from "@/lib/favorites/local-mirror"
import { useBrand } from "@/contexts/BrandContext"
import { LinceMark } from "@/components/icons/LinceMark"

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  SidebarRail,
} from "@/components/ui/sidebar"
import { Skeleton } from "@/components/ui/skeleton"

import {
  BarChart3Icon,
  BriefcaseIcon,
  CalendarClockIcon,
  ChevronDown,
  ChevronUp,
  ContrastIcon,
  CrownIcon,
  TargetIcon,
  DollarSignIcon,
  FlaskConicalIcon,
  GaugeIcon,
  GitMergeIcon,
  HeartIcon,
  HomeIcon,
  LayersIcon,
  LogOutIcon,
  LucideIcon,
  MapIcon,
  MoreHorizontalIcon,
  PaletteIcon,
  PickaxeIcon,
  ScanBarcodeIcon,
  ScanFaceIcon,
  ShieldCheckIcon,
  ShoppingBasketIcon,
  ShoppingCartIcon,
  SparklesIcon,
  TimerIcon,
  UserIcon,
} from "lucide-react"

interface NavItem {
  title: string
  href: string
  icon: LucideIcon
  items?: { title: string; href: string; icon?: LucideIcon }[]
}

const NAV_GROUPS: { label: string | null; items: NavItem[] }[] = [
  {
    label: null,
    items: [
      { title: "Analytics", href: "/admin/analytics", icon: GaugeIcon },
      { title: "Saúde dos Dados", href: "/admin/data-health", icon: ShieldCheckIcon },
      { title: "Performance", href: "/admin/performance", icon: TimerIcon },
      { title: "Marketing", href: "/admin/marketing", icon: BriefcaseIcon },
      { title: "Brand", href: "/admin/brand", icon: PaletteIcon },
    ],
  },
  {
    label: "Product & Catalog",
    items: [
      { title: "Categories", href: "/admin/categories", icon: LayersIcon },
      { title: "Priorities", href: "/admin/priorities", icon: CrownIcon },
      { title: "Relevance", href: "/admin/relevance", icon: TargetIcon },
      { title: "AI Classifier", href: "/admin/priorities/ai", icon: SparklesIcon },
    ],
  },
  {
    label: "Discovery & Scraping",
    items: [
      { title: "Discovery", href: "/admin/discovery", icon: MapIcon },
      { title: "Bulk Scrape", href: "/admin/bulk-scrape", icon: PickaxeIcon },
      { title: "Test Scrapers", href: "/admin/test", icon: FlaskConicalIcon },
      { title: "Product stats UI", href: "/admin/product-stats-preview", icon: BarChart3Icon },
    ],
  },
  {
    label: "Database",
    items: [
      { title: "Prices", href: "/admin/dashboard/prices", icon: DollarSignIcon },
      { title: "Store Products", href: "/admin/dashboard/store_products", icon: ShoppingCartIcon },
      { title: "Trade Items", href: "/admin/trade-items", icon: ScanBarcodeIcon },
      { title: "Canonical Matches", href: "/admin/canonical-matches", icon: GitMergeIcon },
    ],
  },
  {
    label: "Operations",
    items: [
      { title: "Schedule", href: "/admin/schedule", icon: CalendarClockIcon },
      { title: "Scrape History", href: "/admin/scrape-history", icon: TimerIcon },
    ],
  },
]

export function AdminSidebar() {
  const pathname = usePathname()

  return (
    <Sidebar collapsible="icon" className="pt-[env(safe-area-inset-top,0px)] pb-[env(safe-area-inset-bottom,0px)]">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SiteNavigationDropup />
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent className="gap-0 pt-2">
        {NAV_GROUPS.map((group) => (
          <SidebarGroup key={group.label}>
            {group.label && <SidebarGroupLabel>{group.label}</SidebarGroupLabel>}
            <SidebarGroupContent>
              <SidebarMenu>
                {group.items.map((item) =>
                  item.items ? (
                    <CollapsibleNavItem key={item.href} item={item} pathname={pathname} />
                  ) : (
                    <SidebarMenuItem key={item.href}>
                      <SidebarMenuButton asChild isActive={pathname === item.href} tooltip={item.title}>
                        <Link href={item.href}>
                          <item.icon />
                          <span>{item.title}</span>
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  ),
                )}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>

      <SidebarFooter>
        <SidebarMenu className="gap-2">
          <SidebarMenuItem>
            <UserDropup />
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>

      <SidebarRail />
    </Sidebar>
  )
}

function CollapsibleNavItem({ item, pathname }: { item: NavItem; pathname: string }) {
  return (
    <Collapsible asChild defaultOpen className="group/collapsible">
      <SidebarMenuItem>
        <CollapsibleTrigger asChild>
          <SidebarMenuButton tooltip={item.title} isActive={pathname === item.href}>
            <item.icon />
            <span>{item.title}</span>
            <ChevronDown className="ml-auto transition-transform duration-200 group-data-[state=open]/collapsible:rotate-180" />
          </SidebarMenuButton>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <SidebarMenuSub>
            {item.items?.map((subItem) => (
              <SidebarMenuSubItem key={subItem.href}>
                <SidebarMenuSubButton asChild isActive={pathname === subItem.href}>
                  <Link href={subItem.href}>
                    {subItem.icon && <subItem.icon className="size-4" />}
                    <span>{subItem.title}</span>
                  </Link>
                </SidebarMenuSubButton>
              </SidebarMenuSubItem>
            ))}
          </SidebarMenuSub>
        </CollapsibleContent>
      </SidebarMenuItem>
    </Collapsible>
  )
}

const SITE_NAV_ITEMS = [
  { title: "Home", href: "/", icon: HomeIcon },
  { title: "Products", href: "/products", icon: ShoppingBasketIcon },
  { title: "Favorites", href: "/favorites", icon: HeartIcon },
]

function SiteNavigationDropup() {
  const brand = useBrand()
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <SidebarMenuButton
          size="lg"
          tooltip="Go to Site"
          className="data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground"
        >
          <span className="flex size-7 shrink-0 items-center justify-center">
            <LinceMark {...brand.mark} className="size-7" />
          </span>
          <div className="grid flex-1 text-left text-sm leading-tight">
            <span className="truncate font-semibold">{brand.displayName}</span>
            <span className="text-muted-foreground truncate text-xs">Admin Dashboard</span>
          </div>
          <ChevronUp className="ml-auto size-4" />
        </SidebarMenuButton>
      </DropdownMenuTrigger>
      <DropdownMenuContent side="right" className="w-(--radix-popper-anchor-width)" align="start" sideOffset={4}>
        <DropdownMenuLabel>Navigate to</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {SITE_NAV_ITEMS.map((item) => (
          <DropdownMenuItem key={item.href} asChild>
            <Link href={item.href} className="flex items-center gap-2">
              <item.icon className="size-4" />
              <span>{item.title}</span>
            </Link>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function UserDropup() {
  const { user, profile, isLoading } = useUser()
  const { resolvedTheme: theme, setTheme } = useTheme()
  const router = useRouter()

  if (isLoading) {
    return (
      <SidebarMenuButton size="lg" className="pointer-events-none">
        <Skeleton className="size-8 rounded-lg" />
        <div className="grid flex-1 gap-1">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-3 w-16" />
        </div>
      </SidebarMenuButton>
    )
  }

  if (!user) {
    return (
      <SidebarMenuButton size="lg" tooltip="Sign In" onClick={() => router.push("/login")}>
        <span className="bg-background flex size-8 items-center justify-center rounded-lg border">
          <ScanFaceIcon className="size-4" />
        </span>
        <div className="grid flex-1 text-left text-sm leading-tight">
          <span className="truncate font-semibold">Guest</span>
          <span className="text-muted-foreground truncate text-xs">Sign in to continue</span>
        </div>
      </SidebarMenuButton>
    )
  }

  const userInitial = user.email ? user.email.charAt(0).toUpperCase() : "U"

  const handleSignOut = async () => {
    clearFavoritesMirror()
    const supabase = createClient()
    await supabase.auth.signOut()
    router.push("/")
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <SidebarMenuButton
          size="lg"
          tooltip={user.user_metadata.full_name || user.email}
          className="data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground"
        >
          <Avatar className="size-8 rounded-lg">
            <AvatarImage src={user.user_metadata.avatar_url} alt={user.user_metadata.full_name ?? "User"} />
            <AvatarFallback className="rounded-lg">{userInitial}</AvatarFallback>
          </Avatar>
          <div className="grid flex-1 text-left text-sm leading-tight">
            <span className="truncate font-semibold">{user.user_metadata.full_name}</span>
            <span className="text-muted-foreground truncate text-xs">{profile?.role || "User"}</span>
          </div>
          <MoreHorizontalIcon className="ml-auto size-4" />
        </SidebarMenuButton>
      </DropdownMenuTrigger>
      <DropdownMenuContent side="right" className="w-(--radix-popper-anchor-width)" align="end" sideOffset={4}>
        <DropdownMenuLabel className="font-normal">
          <div className="flex flex-col space-y-1">
            <p className="text-sm leading-none font-medium">{user.user_metadata.full_name}</p>
            <p className="text-muted-foreground text-xs leading-none">{user.email}</p>
          </div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/profile" className="flex items-center gap-2">
            <UserIcon className="size-4" />
            <span>Settings</span>
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href="/favorites" className="flex items-center gap-2">
            <HeartIcon className="size-4" />
            <span>Favorites</span>
          </Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onSelect={(e) => e.preventDefault()}
          onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
        >
          <ContrastIcon className="size-4 dark:rotate-180" />
          <span>{theme === "dark" ? "Light" : "Dark"} Theme</span>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={handleSignOut} className="text-destructive focus:text-destructive">
          <LogOutIcon className="size-4" />
          <span>Sign Out</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
