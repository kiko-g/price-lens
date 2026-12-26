import {
  RELEVANCE_DAILY_THRESHOLD,
  RELEVANCE_LOW_THRESHOLD,
  RELEVANCE_WEIGHTS,
  type RelevanceRun,
} from "@/lib/business/relevance"
import { getRelevanceComparison, getRelevanceLastRun } from "@/lib/queries/relevance"
import { RELEVANCE_STALE_HOURS } from "@/lib/business/refresh-schedule"

import { Badge } from "@/components/ui/badge"
import { Callout } from "@/components/ui/callout"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Stat } from "@/components/ui/stat"
import { AdminWriteOnly } from "@/components/admin/AdminWriteOnly"

import { DisagreementTable } from "@/app/admin/relevance/_components/DisagreementTable"
import { RelevanceMatrix } from "@/app/admin/relevance/_components/RelevanceMatrix"
import { RelevanceRecomputeButton } from "@/app/admin/relevance/_components/RelevanceRecomputeButton"

export const dynamic = "force-dynamic"

const formatCount = (n: number) => n.toLocaleString("pt-PT")

function lastRunLabel(run: RelevanceRun | null): string {
  if (!run) return "Never computed"
  const at = new Date(run.computed_at).toLocaleString("pt-PT", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "Europe/Lisbon",
  })
  return `Computed ${at} (Lisbon) · ${formatCount(run.changed)} changed · ${formatCount(run.duration_ms)}ms`
}

export default async function AdminRelevancePage() {
  const [lastRun, comparison] = await Promise.all([getRelevanceLastRun(), getRelevanceComparison()])
  const { daily } = comparison
  const weights = lastRun?.weights ?? RELEVANCE_WEIGHTS

  return (
    <div className="flex-1 overflow-y-auto p-4 lg:p-6">
      <div className="mx-auto flex max-w-7xl flex-col gap-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold">Relevance</h1>
            <p className="text-muted-foreground text-sm">
              Computed nightly. The scheduler refreshes products by relevance tier and price volatility, and falls back
              to priority when the last run is more than {RELEVANCE_STALE_HOURS} hours old.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Badge variant="secondary" className="text-xs font-normal">
              {lastRunLabel(lastRun)}
            </Badge>
            <AdminWriteOnly>
              <RelevanceRecomputeButton />
            </AdminWriteOnly>
          </div>
        </div>

        {comparison.scored === 0 && (
          <Callout variant="warning">
            No relevance scores yet. They are computed by the nightly data-health cron, or press Recompute.
          </Callout>
        )}

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          <Stat label="Available" value={formatCount(comparison.available)} />
          <Stat label="Scored" value={formatCount(comparison.scored)} />
          <Stat label="Daily by priority (P5)" value={formatCount(daily.priority)} />
          <Stat label={`Daily by relevance (${RELEVANCE_DAILY_THRESHOLD}+)`} value={formatCount(daily.relevance)} />
          <Stat label="Daily in both" value={formatCount(daily.both)} />
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Priority × relevance</CardTitle>
            <CardDescription>Available products by priority (rows) and relevance band (columns).</CardDescription>
          </CardHeader>
          <CardContent>
            <RelevanceMatrix matrix={comparison.matrix} />
          </CardContent>
        </Card>

        <div className="grid gap-6 xl:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Priority 5, relevance below {RELEVANCE_LOW_THRESHOLD}</CardTitle>
              <CardDescription>Refreshed daily today, but relevance would refresh them rarely.</CardDescription>
            </CardHeader>
            <CardContent>
              <DisagreementTable rows={comparison.priorityOnly} emptyMessage="No priority-5 products score this low." />
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Relevance {RELEVANCE_DAILY_THRESHOLD}+, priority 2 or lower</CardTitle>
              <CardDescription>
                Relevance would refresh these daily; priority checks them weekly or less.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <DisagreementTable
                rows={comparison.relevanceOnly}
                emptyMessage="No low-priority products score this high."
              />
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Weights</CardTitle>
            <CardDescription>
              Category scales with the category default priority (0–5). A manual priority of 0 vetoes a product; 1–5
              sets a floor of 10, 30, 50, 70 or 90.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            {Object.entries(weights).map(([key, value]) => (
              <Badge key={key} variant="outline" className="font-normal tabular-nums">
                {key}: {value}
              </Badge>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
