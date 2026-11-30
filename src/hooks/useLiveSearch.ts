"use client"

import { useState, useEffect } from "react"
import { useQuery } from "@tanstack/react-query"
import { fetchQuickStoreProducts, type StoreProductWithMeta } from "@/hooks/useStoreProducts"

interface UseLiveSearchOptions {
  debounceMs?: number
  minChars?: number
  limit?: number
  enabled?: boolean
}

interface UseLiveSearchReturn {
  results: StoreProductWithMeta[]
  isLoading: boolean
  isDebouncing: boolean
  retry: () => void
  isUnavailable: boolean
  isEmpty: boolean
}

export function useLiveSearch(query: string, options: UseLiveSearchOptions = {}): UseLiveSearchReturn {
  const { debounceMs = 225, minChars = 3, limit = 5, enabled = true } = options

  const [debouncedQuery, setDebouncedQuery] = useState("")
  const trimmed = query.trim()
  const isDebouncing = trimmed.length >= minChars && trimmed !== debouncedQuery

  useEffect(() => {
    if (trimmed.length < minChars) {
      setDebouncedQuery("")
      return
    }

    const timer = setTimeout(() => {
      setDebouncedQuery(trimmed)
    }, debounceMs)

    return () => clearTimeout(timer)
  }, [trimmed, debounceMs, minChars])

  const shouldFetch = enabled && trimmed.length >= minChars && !isDebouncing

  const { data, isLoading, isSuccess, isError, isPaused, refetch } = useQuery({
    queryKey: ["storeProductsQuick", debouncedQuery, limit],
    queryFn: ({ signal }) => fetchQuickStoreProducts(debouncedQuery, limit, signal),
    enabled: shouldFetch,
    staleTime: 1000 * 60 * 5,
    refetchOnWindowFocus: false,
    retry: false,
  })

  const results = shouldFetch && data ? data.data : []

  return {
    results,
    isLoading: enabled && (isDebouncing || (shouldFetch && isLoading)),
    retry: () => {
      void refetch()
    },
    isUnavailable: shouldFetch && !data && (isError || isPaused),
    isDebouncing,
    isEmpty: shouldFetch && isSuccess && results.length === 0,
  }
}
