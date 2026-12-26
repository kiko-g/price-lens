"use client"

import { useTranslations } from "next-intl"

import { DEAL_MIN_DISCOUNT_OPTIONS, DEAL_SORTS, type DealCategoryCount, type DealSort } from "@/lib/business/deals"
import { cn } from "@/lib/utils"

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"

const ANY_DISCOUNT = "any"

type Props = {
  categories: DealCategoryCount[]
  categoryId: number | undefined
  minDiscount: number | undefined
  sort: DealSort
  onCategoryChange: (categoryId: number | null) => void
  onMinDiscountChange: (minDiscount: number | null) => void
  onSortChange: (sort: DealSort) => void
}

export function DealsFilterBar({
  categories,
  categoryId,
  minDiscount,
  sort,
  onCategoryChange,
  onMinDiscountChange,
  onSortChange,
}: Props) {
  const t = useTranslations("deals")

  const chipClass = (active: boolean) =>
    cn(
      "inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-sm font-medium transition-colors",
      active
        ? "border-primary bg-primary/10 text-foreground"
        : "border-border bg-muted/20 text-muted-foreground hover:bg-muted/40 hover:text-foreground",
    )

  return (
    <div className="flex flex-col gap-3">
      <div
        role="group"
        aria-label={t("filters.categoriesLabel")}
        className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 lg:mx-0 lg:flex-wrap lg:px-0"
      >
        <button
          type="button"
          aria-pressed={categoryId == null}
          onClick={() => onCategoryChange(null)}
          className={chipClass(categoryId == null)}
        >
          {t("filters.allCategories")}
        </button>
        {categories.map((category) => (
          <button
            key={category.categoryId}
            type="button"
            aria-pressed={categoryId === category.categoryId}
            onClick={() => onCategoryChange(categoryId === category.categoryId ? null : category.categoryId)}
            className={chipClass(categoryId === category.categoryId)}
          >
            {category.name}
            <span className="text-muted-foreground text-xs tabular-nums">{category.deals.toLocaleString("pt-PT")}</span>
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
        <Select
          value={minDiscount != null ? String(minDiscount) : ANY_DISCOUNT}
          onValueChange={(value) => onMinDiscountChange(value === ANY_DISCOUNT ? null : parseInt(value, 10))}
        >
          <SelectTrigger className="h-10 w-full sm:w-48" aria-label={t("filters.minDiscountLabel")}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ANY_DISCOUNT}>{t("filters.anyDiscount")}</SelectItem>
            {DEAL_MIN_DISCOUNT_OPTIONS.map((option) => (
              <SelectItem key={option} value={String(option)}>
                {t("filters.minDiscountOption", { value: option })}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={sort} onValueChange={(value) => onSortChange(value as DealSort)}>
          <SelectTrigger className="h-10 w-full sm:w-48" aria-label={t("filters.sortLabel")}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {DEAL_SORTS.map((option) => (
              <SelectItem key={option} value={option}>
                {t(`sort.${option}`)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
  )
}
