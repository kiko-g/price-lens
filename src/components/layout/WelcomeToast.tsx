"use client"

import { useEffect } from "react"
import { useSearchParams } from "next/navigation"
import { useTranslations } from "next-intl"
import { toast } from "sonner"
import { HeartIcon } from "lucide-react"

export function WelcomeToast() {
  const searchParams = useSearchParams()
  const t = useTranslations("layout.welcomeToast")

  useEffect(() => {
    if (searchParams.get("welcome") !== "1") return
    if (sessionStorage.getItem("pl_welcomed")) return

    sessionStorage.setItem("pl_welcomed", "1")

    const url = new URL(window.location.href)
    url.searchParams.delete("welcome")
    window.history.replaceState({}, "", url.toString())

    setTimeout(() => {
      toast(t("title"), {
        description: t("description"),
        icon: <HeartIcon className="text-destructive size-4" />,
        duration: 5000,
      })
    }, 500)
  }, [searchParams, t])

  return null
}
