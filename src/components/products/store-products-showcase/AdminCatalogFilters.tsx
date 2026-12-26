"use client"

import type { ReactNode } from "react"
import { useTranslations } from "next-intl"
import type { PrioritySource } from "@/types"
import { PRODUCT_PRIORITY_LEVELS } from "@/lib/business/priority"
import { PriceRangeFilter } from "./FilterControls"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import { PriorityBubble } from "@/components/products/PriorityBubble"
import { BotIcon, CircleCheckIcon, CrownIcon, HandIcon } from "lucide-react"

const PRIORITY_LEVELS_DESC = PRODUCT_PRIORITY_LEVELS.filter((level) => level !== 0).sort((a, b) => b - a)
const SOURCES: { value: PrioritySource; icon: typeof BotIcon; labelKey: "sourceAi" | "sourceManual" }[] = [
  { value: "ai", icon: BotIcon, labelKey: "sourceAi" },
  { value: "manual", icon: HandIcon, labelKey: "sourceManual" },
]

export interface AdminCatalogFiltersProps {
  idPrefix: string
  orderByPriority: boolean
  onlyAvailable: boolean
  selectedPriorities: number[]
  selectedSources: PrioritySource[]
  priceMin: string
  priceMax: string
  onTogglePriorityOrder: () => void
  onToggleAvailable: () => void
  onPriorityToggle: (level: number) => void
  onClearPriority: () => void
  onSourceToggle: (source: PrioritySource) => void
  onClearSources: () => void
  onPriceRangeChange: (min: string, max: string) => void
}

/** Scraping and catalog-maintenance filters. Rendered only for admins and reviewers. */
export function AdminCatalogFilters({
  idPrefix,
  orderByPriority,
  onlyAvailable,
  selectedPriorities,
  selectedSources,
  priceMin,
  priceMax,
  onTogglePriorityOrder,
  onToggleAvailable,
  onPriorityToggle,
  onClearPriority,
  onSourceToggle,
  onClearSources,
  onPriceRangeChange,
}: AdminCatalogFiltersProps) {
  const t = useTranslations("products.showcase.filters")

  return (
    <div className="flex flex-col gap-4">
      <FilterGroup title={t("admin.options")}>
        <CheckRow
          id={`${idPrefix}-order-by-priority`}
          checked={orderByPriority}
          onChange={onTogglePriorityOrder}
          icon={<CrownIcon className="h-4 w-4" />}
          label={t("admin.orderByPriority")}
        />
        <CheckRow
          id={`${idPrefix}-only-available`}
          checked={onlyAvailable}
          onChange={onToggleAvailable}
          icon={<CircleCheckIcon className="h-4 w-4" />}
          label={t("admin.onlyAvailable")}
        />
      </FilterGroup>

      <FilterGroup
        title={t("admin.priority")}
        onClear={selectedPriorities.length > 0 ? onClearPriority : undefined}
        clearLabel={t("clear")}
      >
        {PRIORITY_LEVELS_DESC.map((level) => (
          <CheckRow
            key={level}
            id={`${idPrefix}-priority-${level}`}
            checked={selectedPriorities.includes(level)}
            onChange={() => onPriorityToggle(level)}
            label={<PriorityBubble priority={level} size="sm" useDescription usePeriod />}
          />
        ))}
      </FilterGroup>

      <FilterGroup
        title={t("admin.prioritySource")}
        onClear={selectedSources.length > 0 ? onClearSources : undefined}
        clearLabel={t("clear")}
      >
        {SOURCES.map(({ value, icon: Icon, labelKey }) => (
          <CheckRow
            key={value}
            id={`${idPrefix}-source-${value}`}
            checked={selectedSources.includes(value)}
            onChange={() => onSourceToggle(value)}
            icon={<Icon className="h-4 w-4" />}
            label={t(`admin.${labelKey}`)}
          />
        ))}
      </FilterGroup>

      <FilterGroup
        title={t("priceRange")}
        onClear={priceMin || priceMax ? () => onPriceRangeChange("", "") : undefined}
        clearLabel={t("clear")}
      >
        <PriceRangeFilter priceMin={priceMin} priceMax={priceMax} onChange={onPriceRangeChange} />
      </FilterGroup>
    </div>
  )
}

function FilterGroup({
  title,
  onClear,
  clearLabel,
  children,
}: {
  title: string
  onClear?: () => void
  clearLabel?: string
  children: ReactNode
}) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <span className="text-muted-foreground text-xs font-medium tracking-wider uppercase">{title}</span>
        {onClear && (
          <button
            type="button"
            onClick={onClear}
            className="text-muted-foreground hover:text-foreground text-xs hover:underline"
          >
            {clearLabel}
          </button>
        )}
      </div>
      {children}
    </div>
  )
}

function CheckRow({
  id,
  checked,
  onChange,
  icon,
  label,
}: {
  id: string
  checked: boolean
  onChange: () => void
  icon?: ReactNode
  label: ReactNode
}) {
  return (
    <div className="flex items-center space-x-2">
      <Checkbox id={id} checked={checked} onCheckedChange={onChange} />
      <Label htmlFor={id} className="flex w-full cursor-pointer items-center gap-2 text-sm hover:opacity-80">
        {icon}
        {label}
      </Label>
    </div>
  )
}
