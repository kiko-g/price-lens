"use client"

import { useQuery } from "@tanstack/react-query"
import axios from "axios"

async function fetchFavoritesCount(userId: string) {
  const response = await axios.get(`/api/favorites/count/${userId}`)
  if (response.status !== 200) throw new Error("Failed to fetch favorites count")
  return response.data as { count: number }
}

export function useFavoritesCount(userId: string) {
  const query = useQuery({
    queryKey: ["favoritesCount", userId],
    queryFn: () => fetchFavoritesCount(userId),
    enabled: !!userId,
    staleTime: 1000 * 60 * 2,
  })

  return {
    count: query.data?.count ?? 0,
    isLoading: query.isLoading,
  }
}
