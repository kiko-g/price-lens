import { relevanceBandLabel, type RelevanceComparison } from "@/lib/business/relevance"
import { cn } from "@/lib/utils"

import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"

const PRIORITY_ROWS: (number | null)[] = [5, 4, 3, 2, 1, 0, null]
const BAND_COLUMNS: (number | null)[] = [9, 8, 7, 6, 5, 4, 3, 2, 1, 0, null]

const HEAT_CLASSES = ["", "bg-primary/10", "bg-primary/20", "bg-primary/35", "bg-primary/50"] as const

function heatClass(count: number, max: number): string {
  if (count === 0 || max === 0) return HEAT_CLASSES[0]
  const level = Math.min(HEAT_CLASSES.length - 1, Math.ceil((Math.log(count + 1) / Math.log(max + 1)) * 4))
  return HEAT_CLASSES[level]
}

export function RelevanceMatrix({ matrix }: { matrix: RelevanceComparison["matrix"] }) {
  const counts = new Map(matrix.map((cell) => [`${cell.priority}:${cell.band}`, cell.count]))
  const countFor = (priority: number | null, band: number | null) => counts.get(`${priority}:${band}`) ?? 0
  const max = Math.max(0, ...matrix.map((cell) => cell.count))

  return (
    <div className="overflow-x-auto">
      <Table className="text-xs tabular-nums">
        <TableHeader>
          <TableRow>
            <TableHead className="w-24">Priority</TableHead>
            {BAND_COLUMNS.map((band) => (
              <TableHead key={band ?? "none"} className="text-right">
                {band === null ? "Unscored" : relevanceBandLabel(band)}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {PRIORITY_ROWS.map((priority) => (
            <TableRow key={priority ?? "none"}>
              <TableCell className="font-medium">{priority === null ? "Unset" : `P${priority}`}</TableCell>
              {BAND_COLUMNS.map((band) => {
                const count = countFor(priority, band)
                return (
                  <TableCell
                    key={band ?? "none"}
                    className={cn("text-right", heatClass(count, max), count === 0 && "text-muted-foreground/50")}
                  >
                    {count.toLocaleString("pt-PT")}
                  </TableCell>
                )
              })}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}
