import Link from "next/link"

import type { RelevanceDisagreement } from "@/lib/business/relevance"

import { Badge } from "@/components/ui/badge"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { SupermarketChainBadge } from "@/components/products/SupermarketChainBadge"

function inputChips(inputs: RelevanceDisagreement["inputs"]): string[] {
  const chips: string[] = []
  chips.push(inputs.categoryPriority === null ? "no category" : `category ${inputs.categoryPriority}`)
  if (inputs.favorites > 0) chips.push(`${inputs.favorites} fav`)
  if (inputs.views30d > 0) chips.push(`${inputs.views30d} views`)
  if (inputs.multiChain) chips.push("multi-chain")
  if (!inputs.hasBarcode) chips.push("no barcode")
  if (!inputs.fresh) chips.push("stale price")
  if (inputs.manualPriority !== null) chips.push(`manual P${inputs.manualPriority}`)
  return chips
}

export function DisagreementTable({ rows, emptyMessage }: { rows: RelevanceDisagreement[]; emptyMessage: string }) {
  if (rows.length === 0) return <p className="text-muted-foreground py-6 text-center text-sm">{emptyMessage}</p>

  return (
    <div className="overflow-x-auto">
      <Table className="text-xs">
        <TableHeader>
          <TableRow>
            <TableHead>Product</TableHead>
            <TableHead className="text-right">Priority</TableHead>
            <TableHead className="text-right">Relevance</TableHead>
            <TableHead>Inputs</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={row.id}>
              <TableCell className="max-w-72">
                <div className="flex min-w-0 items-center gap-2">
                  {row.origin_id !== null && <SupermarketChainBadge originId={row.origin_id} variant="logoSmall" />}
                  <Link href={`/products/${row.id}`} className="truncate hover:underline" title={row.name ?? undefined}>
                    {row.name ?? `#${row.id}`}
                  </Link>
                </div>
              </TableCell>
              <TableCell className="text-right tabular-nums">{row.priority ?? "–"}</TableCell>
              <TableCell className="text-right font-semibold tabular-nums">{row.relevance}</TableCell>
              <TableCell>
                <div className="flex flex-wrap gap-1">
                  {inputChips(row.inputs).map((chip) => (
                    <Badge key={chip} variant="outline" size="xs" className="text-[10px] font-normal">
                      {chip}
                    </Badge>
                  ))}
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}
