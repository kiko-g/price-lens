"use client"

import { useEffect, useRef, type ReactNode } from "react"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import { categoryContainsId, useCanonicalCategories } from "./CategoryFilter"
import { parseCategoryId, toCategorySlug } from "./url-state"
import { Skeleton } from "@/components/ui/skeleton"

const SKELETON_WIDTHS = ["w-24", "w-20", "w-28", "w-24", "w-32", "w-20"]

/**
 * Top-level category chips above the product grid. A chip selects the whole category (subcategories
 * included); tapping the selected chip clears it. Deeper picks live in the sidebar and filters drawer.
 */
export function CategoryChips({
  selectedCategorySlug,
  onCategoryChange,
  className,
}: {
  selectedCategorySlug: string
  onCategoryChange: (slug: string) => void
  className?: string
}) {
  const t = useTranslations("products.showcase.filters")
  const { categories, isLoading } = useCanonicalCategories()
  const scrollerRef = useRef<HTMLDivElement>(null)

  const selectedId = parseCategoryId(selectedCategorySlug)
  const activeRootId = selectedId ? (categories.find((c) => categoryContainsId(c, selectedId))?.id ?? null) : null

  useEffect(() => {
    const scroller = scrollerRef.current
    const active = scroller?.querySelector<HTMLElement>("[aria-pressed='true']")
    if (!scroller || !active) return
    const bounds = scroller.getBoundingClientRect()
    const chip = active.getBoundingClientRect()
    if (chip.left < bounds.left || chip.right > bounds.right) {
      scroller.scrollBy({ left: chip.left - bounds.left - 16, behavior: "smooth" })
    }
  }, [activeRootId, categories.length])

  if (isLoading) {
    return (
      <div className={cn("flex shrink-0 gap-2 overflow-hidden", className)}>
        {SKELETON_WIDTHS.map((width, i) => (
          <Skeleton key={i} className={cn("h-9 shrink-0 rounded-full", width)} />
        ))}
      </div>
    )
  }

  if (categories.length === 0) return null

  return (
    <div
      ref={scrollerRef}
      role="group"
      aria-label={t("categoriesHeading")}
      className={cn("no-scrollbar flex shrink-0 gap-2 overflow-x-auto overscroll-x-contain", className)}
    >
      <Chip active={selectedId === null} onClick={() => onCategoryChange("")}>
        {t("allCategories")}
      </Chip>
      {categories.map((category) => {
        const active = activeRootId === category.id
        return (
          <Chip
            key={category.id}
            active={active}
            onClick={() =>
              onCategoryChange(active && selectedId === category.id ? "" : toCategorySlug(category.id, category.name))
            }
          >
            {category.name}
          </Chip>
        )
      })}
    </div>
  )
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "flex h-9 shrink-0 items-center rounded-full border px-3.5 text-sm font-medium whitespace-nowrap transition-colors",
        active
          ? "border-primary bg-primary text-primary-foreground"
          : "bg-background text-muted-foreground hover:bg-accent hover:text-foreground border-border",
      )}
    >
      {children}
    </button>
  )
}
