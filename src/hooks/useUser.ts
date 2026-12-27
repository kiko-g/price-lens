"use client"

import { useMemo } from "react"
import { useUserContext } from "@/contexts/UserContext"

export function useUser() {
  const { user, profile, isAnonymous, isLoading, isProfileLoading, error } = useUserContext()

  // Combine loading states for backward compatibility
  // Consider auth as "loading" until both auth AND profile are resolved
  const combinedLoading = isLoading || (!!user && isProfileLoading)

  return useMemo(
    () => ({
      user,
      profile,
      isAnonymous,
      isLoading: combinedLoading,
      error,
    }),
    [user, profile, isAnonymous, combinedLoading, error],
  )
}
