"use client"

import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useTranslations } from "next-intl"
import { toast } from "sonner"

import { PROFILE_QUERY_KEY, useUserContext } from "@/contexts/UserContext"
import { createClient } from "@/lib/supabase/client"
import type { Profile } from "@/types"

const NO_PREFERENCE: number[] = []

class SignInRequiredError extends Error {}

/** Supermarkets the shopper prefers. Empty means every store. Choosing one creates an anonymous user if needed. */
export function usePreferredStores() {
  const { profile, ensureUser } = useUserContext()
  const queryClient = useQueryClient()
  const t = useTranslations("profile.settings.stores")

  const mutation = useMutation({
    mutationFn: async (originIds: number[]) => {
      const user = await ensureUser()
      if (!user) throw new SignInRequiredError("No session for saving preferred stores")
      const { error } = await createClient()
        .from("profiles")
        .update({ preferred_origin_ids: originIds })
        .eq("id", user.id)
      if (error) throw error
      return originIds
    },
    onMutate: async (originIds) => {
      await queryClient.cancelQueries({ queryKey: PROFILE_QUERY_KEY })
      const previous = queryClient.getQueryData<Profile | null>(PROFILE_QUERY_KEY)
      if (previous) {
        queryClient.setQueryData<Profile>(PROFILE_QUERY_KEY, { ...previous, preferred_origin_ids: originIds })
      }
      return { previous }
    },
    onError: (error, _originIds, context) => {
      console.error("[usePreferredStores] save failed:", error)
      if (context?.previous) queryClient.setQueryData(PROFILE_QUERY_KEY, context.previous)
      toast.error(error instanceof SignInRequiredError ? t("signInRequired") : t("saveFailed"))
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: PROFILE_QUERY_KEY }),
  })

  const selected = profile?.preferred_origin_ids ?? NO_PREFERENCE

  const toggle = (originId: number) => {
    const next = selected.includes(originId) ? selected.filter((id) => id !== originId) : [...selected, originId]
    mutation.mutate(next.sort((a, b) => a - b))
  }

  return { selected, toggle, isSaving: mutation.isPending }
}
