"use client"

import { useRouter } from "next/navigation"
import { useTranslations } from "next-intl"
import { LogOutIcon } from "lucide-react"

import { signInWithGoogle } from "@/app/login/actions"
import { useUser } from "@/hooks/useUser"
import { clearFavoritesMirror, markPendingMergeIfFavorites } from "@/lib/favorites/local-mirror"
import { createClient } from "@/lib/supabase/client"

import { GoogleIcon } from "@/components/icons/GoogleIcon"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"

export function AccountSection() {
  const { user, profile, isAnonymous, isLoading } = useUser()
  const router = useRouter()
  const t = useTranslations("profile.settings.account")
  const tCommon = useTranslations("common")

  if (isLoading) return <AccountSectionSkeleton />

  if (!user || isAnonymous) {
    return (
      <section className="space-y-3" aria-labelledby="settings-account-heading">
        <h2 id="settings-account-heading" className="text-base font-semibold">
          {t("backupTitle")}
        </h2>
        <p className="text-muted-foreground text-sm leading-relaxed">{t("backupBody")}</p>
        <form action={signInWithGoogle} onSubmit={markPendingMergeIfFavorites}>
          <input type="hidden" name="next" value="/profile" />
          <Button type="submit" className="w-full sm:w-auto">
            <GoogleIcon />
            {t("continueWithGoogle")}
          </Button>
        </form>
        <p className="text-muted-foreground text-xs">{t("existingAccountHint")}</p>
      </section>
    )
  }

  const name = profile?.full_name ?? user.user_metadata?.full_name ?? user.email ?? ""
  const avatarUrl = profile?.avatar_url ?? user.user_metadata?.avatar_url
  const roleLabel =
    profile?.role === "admin" ? t("roles.admin") : profile?.role === "reviewer" ? t("roles.reviewer") : null

  const handleSignOut = async () => {
    clearFavoritesMirror()
    const { error } = await createClient().auth.signOut()
    if (error) console.error("[AccountSection] signOut failed:", error)
    router.push("/")
    router.refresh()
  }

  return (
    <section className="space-y-4" aria-labelledby="settings-account-heading">
      <h2 id="settings-account-heading" className="text-base font-semibold">
        {tCommon("labels.account")}
      </h2>
      <div className="flex items-center gap-3">
        <Avatar className="size-12">
          <AvatarImage src={avatarUrl} alt="" />
          <AvatarFallback>{name.charAt(0).toUpperCase()}</AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-2 truncate font-medium">
            <span className="truncate">{name}</span>
            {roleLabel && (
              <Badge size="2xs" variant="outline" roundedness="sm">
                {roleLabel}
              </Badge>
            )}
          </p>
          {user.email && <p className="text-muted-foreground truncate text-sm">{user.email}</p>}
        </div>
      </div>
      <div className="flex flex-col gap-1">
        <p className="text-muted-foreground text-xs">{t("signOutHint")}</p>
        <Button variant="outline" size="sm" onClick={handleSignOut} className="w-fit">
          <LogOutIcon className="h-4 w-4" />
          {tCommon("actions.signOut")}
        </Button>
      </div>
    </section>
  )
}

export function AccountSectionSkeleton() {
  return (
    <div className="space-y-3">
      <Skeleton className="h-5 w-40" />
      <Skeleton className="h-4 w-full" />
      <Skeleton className="h-9 w-48 rounded-md" />
      <Skeleton className="h-3 w-64" />
    </div>
  )
}
