"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Loader2Icon, RefreshCwIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import type { RelevanceRun } from "@/lib/business/relevance"

export function RelevanceRecomputeButton() {
  const router = useRouter()
  const [isPending, setIsPending] = useState(false)

  const recompute = async () => {
    setIsPending(true)
    try {
      const res = await fetch("/api/admin/relevance/recompute", { method: "POST" })
      const body = (await res.json()) as RelevanceRun | { error: string }
      if (!res.ok || "error" in body) throw new Error("error" in body ? body.error : `HTTP ${res.status}`)
      toast.success("Relevance recomputed", {
        description: `${body.changed.toLocaleString("pt-PT")} changed, ${body.removed.toLocaleString("pt-PT")} removed in ${body.duration_ms.toLocaleString("pt-PT")}ms`,
      })
      router.refresh()
    } catch (err) {
      console.error("[RelevanceRecomputeButton] recompute failed:", err)
      toast.error("Could not recompute relevance", { description: err instanceof Error ? err.message : undefined })
    } finally {
      setIsPending(false)
    }
  }

  return (
    <Button variant="outline" size="sm" onClick={recompute} disabled={isPending}>
      {isPending ? <Loader2Icon className="animate-spin" /> : <RefreshCwIcon />}
      Recompute
    </Button>
  )
}
