"use client"

import { useState } from "react"
import { useTranslations } from "next-intl"

import { cn } from "@/lib/utils"
import type { StoreProduct } from "@/types"
import { useFavoriteToggle } from "@/hooks/useFavoriteToggle"

import { Button } from "@/components/ui/button"
import { LoginPrompt } from "@/components/auth/LoginPrompt"
import { HeartIcon } from "lucide-react"

export function FavoriteButton({ storeProduct, compact = false }: { storeProduct: StoreProduct; compact?: boolean }) {
  const { toggleFavorite, isLoading } = useFavoriteToggle()
  const [isFavorited, setIsFavorited] = useState(storeProduct.is_favorited ?? false)
  const [loginPromptOpen, setLoginPromptOpen] = useState(false)
  const t = useTranslations("products.favoriteButton")

  const favoriteLoading = isLoading(storeProduct.id ?? 0)
  const label = isFavorited ? t("removeLabel") : t("addLabel")

  const handleToggleFavorite = async () => {
    if (!storeProduct.id) return

    const result = await toggleFavorite(storeProduct.id, isFavorited, storeProduct.name)
    if (result.needsSignIn) {
      setLoginPromptOpen(true)
      return
    }
    if (result.success) {
      setIsFavorited(result.newState)
    }
  }

  return (
    <>
      <Button
        variant="outline"
        size={compact ? "icon-lg" : "sm"}
        onClick={handleToggleFavorite}
        disabled={favoriteLoading}
        title={label}
        aria-label={label}
      >
        <HeartIcon
          className={cn(
            "h-4 w-4",
            isFavorited ? "fill-destructive stroke-destructive" : "stroke-foreground fill-none",
            favoriteLoading && "animate-pulse",
          )}
        />
        {!compact ? label : null}
      </Button>
      <LoginPrompt open={loginPromptOpen} onOpenChange={setLoginPromptOpen} />
    </>
  )
}
