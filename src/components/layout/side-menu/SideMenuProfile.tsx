"use client"

import Link from "next/link"
import { useTranslations } from "next-intl"
import { ChevronRightIcon, LogInIcon } from "lucide-react"

import { cn } from "@/lib/utils"
import { useUser } from "@/hooks/useUser"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Skeleton } from "@/components/ui/skeleton"

export function SideMenuProfile({ isActive, onNavigate }: { isActive: boolean; onNavigate: () => void }) {
  const { user, isAnonymous, isLoading } = useUser()
  const tCommon = useTranslations("common")
  const tMenu = useTranslations("layout.navSheet")

  if (isLoading) {
    return (
      <div className="flex h-14 items-center gap-3 px-3">
        <Skeleton className="size-9 rounded-full" />
        <Skeleton className="h-4 w-32 rounded-full" />
      </div>
    )
  }

  if (!user || isAnonymous) {
    return (
      <Link
        href="/login"
        onClick={onNavigate}
        className="hover:bg-foreground/5 active:bg-foreground/10 flex h-14 items-center gap-3 rounded-2xl px-3 transition-colors"
      >
        <span className="bg-foreground/5 flex size-9 items-center justify-center rounded-full">
          <LogInIcon className="size-4" />
        </span>
        <span className="flex-1 text-[15px] font-medium">{tMenu("signIn")}</span>
        <ChevronRightIcon className="text-muted-foreground size-4" />
      </Link>
    )
  }

  const name = user.user_metadata.full_name ?? tCommon("labels.profile")

  return (
    <Link
      href="/profile"
      onClick={onNavigate}
      aria-current={isActive ? "page" : undefined}
      className={cn(
        "hover:bg-foreground/5 active:bg-foreground/10 flex h-14 items-center gap-3 rounded-2xl px-3 transition-colors",
        isActive && "bg-foreground/5",
      )}
    >
      <Avatar className="size-9">
        <AvatarImage src={user.user_metadata.avatar_url} alt="" />
        <AvatarFallback className="text-xs">{name.charAt(0).toUpperCase()}</AvatarFallback>
      </Avatar>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15px] leading-tight font-medium">{name}</span>
        {user.email && <span className="text-muted-foreground block truncate text-xs leading-tight">{user.email}</span>}
      </span>
      <ChevronRightIcon className="text-muted-foreground size-4 shrink-0" />
    </Link>
  )
}
