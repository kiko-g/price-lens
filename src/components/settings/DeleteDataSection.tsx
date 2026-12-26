"use client"

import { useState } from "react"
import { useTranslations } from "next-intl"
import { toast } from "sonner"
import { TrashIcon } from "lucide-react"

import { deleteAccount } from "@/app/login/actions"
import { useUser } from "@/hooks/useUser"
import { clearFavoritesMirror } from "@/lib/favorites/local-mirror"

import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"

/** Shown whenever there is a user, anonymous or not, since both hold personal data. */
export function DeleteDataSection() {
  const { user } = useUser()
  const [isDeleting, setIsDeleting] = useState(false)
  const t = useTranslations("profile.settings.danger")

  if (!user) return null

  async function handleDelete() {
    if (!confirm(t("confirm"))) return
    setIsDeleting(true)
    // Cleared first: a successful delete redirects. If it fails, the next sync rebuilds the copy from the server.
    clearFavoritesMirror()
    try {
      await deleteAccount()
    } catch (error) {
      console.error("[DeleteDataSection] deleteAccount failed:", error)
      toast.error(t("error"))
      setIsDeleting(false)
    }
  }

  return (
    <>
      <Separator />
      <section className="space-y-3" aria-labelledby="settings-danger-heading">
        <h2 id="settings-danger-heading" className="text-destructive text-base font-semibold">
          {t("title")}
        </h2>
        <p className="text-muted-foreground text-xs">{t("body")}</p>
        <Button variant="destructive" size="sm" onClick={handleDelete} disabled={isDeleting}>
          <TrashIcon className="h-4 w-4" />
          {isDeleting ? t("deleting") : t("deleteAction")}
        </Button>
      </section>
    </>
  )
}
