"use client"

import { useEffect, useRef, useState, type ReactNode } from "react"
import { CanonicalCategory } from "@/types"
import { type SearchType, type SortByType } from "@/types/business"
import { SORT_OPTIONS_GROUPS, ALL_SORT_LABELS } from "@/lib/business/filters"
import { cn } from "@/lib/utils"
import { SupermarketChainBadge, getSupermarketChainName } from "@/components/products/SupermarketChainBadge"
import { SupermarketChain } from "@/types/business"
import { toCategorySlug, parseCategoryId } from "./url-state"
import { categoryContainsId, useCanonicalCategories, useFlatCategories, type FlatCategory } from "./CategoryFilter"
import { AdminCatalogFilters } from "./AdminCatalogFilters"
import type { PrioritySource } from "@/types"
import { useCanAccessAdmin } from "@/contexts/UserContext"

import { useScrollDirection } from "@/hooks/useScrollDirection"
import { Drawer, DrawerContent, DrawerTitle } from "@/components/ui/drawer"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Switch } from "@/components/ui/switch"
import { SearchContainer } from "@/components/layout/search"
import {
  BadgePercentIcon,
  ChevronDownIcon,
  CircleCheckIcon,
  FilterIcon,
  Loader2Icon,
  SearchIcon,
  StoreIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
} from "lucide-react"
import { useTranslations } from "next-intl"

const BREADCRUMB_DISPLAY_SEP = " > "

// ============================================================================
// MobileNav
// ============================================================================

interface MobileNavProps {
  query: string
  isSearching: boolean
  loadedCount: number
  totalCount: number | null
  /** When totalCount is unknown (fast pagination), true means more pages may exist */
  hasMoreProducts: boolean
  activeFilterCount: number
  filterParts?: string[]
  onFilterPress: () => void
}

export function MobileNav({
  query,
  isSearching,
  loadedCount,
  totalCount,
  hasMoreProducts,
  activeFilterCount,
  filterParts,
  onFilterPress,
}: MobileNavProps) {
  const t = useTranslations("products.showcase")
  const scrollDirection = useScrollDirection()
  const hidden = scrollDirection === "down"
  const countBadgeText =
    loadedCount > 0
      ? totalCount != null
        ? `${loadedCount}/${totalCount}`
        : hasMoreProducts
          ? `${loadedCount}+`
          : String(loadedCount)
      : ""

  return (
    <div
      className={cn(
        "sticky top-(--header-height) z-50 grid transition-[grid-template-rows] duration-300 ease-in-out lg:hidden",
        hidden ? "grid-rows-[0fr]" : "grid-rows-[1fr]",
      )}
    >
      <nav className="overflow-hidden">
        <div className="dark:bg-base-950/95 mx-auto flex w-full items-center gap-2 border-b bg-white/95 px-4 py-2.5 backdrop-blur backdrop-filter">
          <SearchContainer initialQuery={query} registerKeyboardShortcut={false}>
            <button
              type="button"
              className="active:bg-accent flex w-full items-center gap-2.5 rounded-lg border px-3 py-2.5"
            >
              {isSearching ? (
                <Loader2Icon className="text-muted-foreground h-4 w-4 shrink-0 animate-spin" />
              ) : (
                <SearchIcon className="text-muted-foreground h-4 w-4 shrink-0" />
              )}
              {query ? (
                <span className="text-foreground flex-1 truncate text-left text-sm">{query}</span>
              ) : filterParts && filterParts.length > 0 ? (
                <span className="flex min-w-0 flex-1 items-center gap-1 overflow-hidden">
                  {filterParts.map((part) => (
                    <span
                      key={part}
                      className="text-muted-foreground shrink-0 rounded border px-1.5 py-0.5 text-xs leading-none"
                    >
                      {part}
                    </span>
                  ))}
                </span>
              ) : (
                <span className="text-muted-foreground flex-1 truncate text-left text-sm">
                  {t("mobile.navSearchPlaceholder")}
                </span>
              )}
              {loadedCount > 0 && (
                <span
                  className="text-muted-foreground shrink-0 text-xs tabular-nums"
                  title={
                    totalCount != null
                      ? t("mobile.navTitleWithTotal", { loaded: loadedCount, total: totalCount })
                      : hasMoreProducts
                        ? t("mobile.navTitleWithMore", { loaded: loadedCount })
                        : t("mobile.navTitleLoaded", { loaded: loadedCount })
                  }
                >
                  {countBadgeText}
                </span>
              )}
            </button>
          </SearchContainer>
          <button
            type="button"
            onClick={onFilterPress}
            aria-label={t("mobile.filtersAndSortTitle")}
            className="active:bg-accent relative flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border"
          >
            <FilterIcon className="text-muted-foreground h-4 w-4" />
            {activeFilterCount > 0 && (
              <span className="bg-destructive text-destructive-foreground absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full px-0.5 text-[10px] font-bold">
                {activeFilterCount}
              </span>
            )}
          </button>
        </div>
      </nav>
    </div>
  )
}

// ============================================================================
// Shared sub-view header
// ============================================================================

function SubViewHeader({ title, onBack }: { title: string; onBack: () => void }) {
  const t = useTranslations("products.showcase")
  return (
    <div className="flex items-center gap-3 px-4 pb-4">
      <button
        type="button"
        onClick={onBack}
        className="active:bg-accent -ml-1 flex h-8 w-8 items-center justify-center rounded-full"
        aria-label={t("mobile.goBackAria")}
      >
        <ChevronLeftIcon className="h-5 w-5" />
      </button>
      <h2 className="text-lg font-semibold">{title}</h2>
    </div>
  )
}

// ============================================================================
// Summary row (used on the main filters view)
// ============================================================================

function FilterSummaryRow({
  label,
  value,
  onClick,
  isLast,
}: {
  label: string
  value: string
  onClick: () => void
  isLast?: boolean
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn("flex w-full items-center justify-between py-4", !isLast && "border-b")}
    >
      <div className="flex flex-col items-start gap-0.5">
        <span className="text-sm font-semibold">{label}</span>
        <span className="text-muted-foreground text-xs">{value}</span>
      </div>
      <ChevronRightIcon className="text-muted-foreground h-4 w-4 shrink-0" />
    </button>
  )
}

// ============================================================================
// Helper: store origin summary text
// ============================================================================

function storeOriginSummary(selectedOrigins: number[]): string {
  if (selectedOrigins.length === 0) return "All stores"
  return selectedOrigins
    .map((id) => getSupermarketChainName(id))
    .filter(Boolean)
    .join(", ")
}

function brandSummary(brand: string): string {
  const parts = brand
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
  if (parts.length === 0) return "Any brand"
  if (parts.length === 1) return parts[0]!
  return `${parts.length} brands`
}

// ============================================================================
// MobileFiltersDrawer
// ============================================================================

type DrawerView = "filters" | "categories" | "sort" | "stores" | "brand"

export interface MobileFiltersDrawerProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  activeFilterCount: number
  localFilters: {
    searchType: SearchType
    sortBy: SortByType
    origin: string
    orderByPriority: boolean
    onlyAvailable: boolean
    onlyDiscounted: boolean
    priority: string
    source: string
    category: string
    priceMin: string
    priceMax: string
    brand: string
  }
  selectedOrigins: number[]
  selectedPriorities: number[]
  selectedSources: PrioritySource[]
  /** Mobile store sheet: replace selection (empty = all stores, same as cleared filter). */
  onSetOrigins: (originIds: number[]) => void
  onPriorityToggle: (level: number) => void
  onClearPriority: () => void
  onSourceToggle: (source: PrioritySource) => void
  onClearSources: () => void
  onCategoryChange: (categorySlug: string) => void
  onSortChange: (sort: SortByType) => void
  onTogglePriorityOrder: () => void
  onToggleAvailable: () => void
  onToggleDiscounted: () => void
  onBrandChange: (brand: string) => void
  onPriceRangeChange: (min: string, max: string) => void
}

export function MobileFiltersDrawer({
  open,
  onOpenChange,
  activeFilterCount,
  localFilters,
  selectedOrigins,
  selectedPriorities,
  selectedSources,
  onSetOrigins,
  onPriorityToggle,
  onClearPriority,
  onSourceToggle,
  onClearSources,
  onCategoryChange,
  onSortChange,
  onTogglePriorityOrder,
  onToggleAvailable,
  onToggleDiscounted,
  onBrandChange,
  onPriceRangeChange,
}: MobileFiltersDrawerProps) {
  const t = useTranslations("products.showcase")
  const [view, setView] = useState<DrawerView>("filters")
  const { categories } = useCanonicalCategories()
  const flatCategories = useFlatCategories(categories)
  const selectedCatId = parseCategoryId(localFilters.category)
  const selectedCat = flatCategories.find((c) => c.id === selectedCatId)

  useEffect(() => {
    if (!open) setView("filters")
  }, [open])

  const sortLabel = ALL_SORT_LABELS[localFilters.sortBy]?.label ?? localFilters.sortBy

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent className="max-h-[85svh] min-h-[min(24rem,72svh)] lg:hidden">
        <DrawerTitle className="sr-only">{t("mobile.filtersAndSortTitle")}</DrawerTitle>
        {view === "categories" ? (
          <MobileCategoryPickerView
            categories={categories}
            flatCategories={flatCategories}
            selectedCategorySlug={localFilters.category}
            onSelect={(slug) => {
              onCategoryChange(slug)
              setView("filters")
            }}
            onBack={() => setView("filters")}
          />
        ) : view === "sort" ? (
          <MobileSortPickerView
            currentSort={localFilters.sortBy}
            onSelect={(sort) => {
              onSortChange(sort)
              setView("filters")
            }}
            onBack={() => setView("filters")}
          />
        ) : view === "brand" ? (
          <MobileBrandFilterView
            brand={localFilters.brand}
            onChange={onBrandChange}
            onBack={() => setView("filters")}
          />
        ) : view === "stores" ? (
          <MobileStorePickerView
            selectedOrigins={selectedOrigins}
            onSetOrigins={onSetOrigins}
            onBack={() => setView("filters")}
          />
        ) : (
          <MainFiltersView
            sortLabel={sortLabel}
            categorySummary={selectedCat ? selectedCat.breadcrumb : t("mobile.categoryAll")}
            storeSummary={storeOriginSummary(selectedOrigins)}
            brandSummaryText={brandSummary(localFilters.brand)}
            activeFilterCount={activeFilterCount}
            onlyDiscounted={localFilters.onlyDiscounted}
            onToggleDiscounted={onToggleDiscounted}
            onViewChange={setView}
            adminFilters={
              <AdminCatalogFilters
                idPrefix="mobile"
                orderByPriority={localFilters.orderByPriority}
                onlyAvailable={localFilters.onlyAvailable}
                selectedPriorities={selectedPriorities}
                selectedSources={selectedSources}
                priceMin={localFilters.priceMin}
                priceMax={localFilters.priceMax}
                onTogglePriorityOrder={onTogglePriorityOrder}
                onToggleAvailable={onToggleAvailable}
                onPriorityToggle={onPriorityToggle}
                onClearPriority={onClearPriority}
                onSourceToggle={onSourceToggle}
                onClearSources={onClearSources}
                onPriceRangeChange={onPriceRangeChange}
              />
            }
          />
        )}
      </DrawerContent>
    </Drawer>
  )
}

// ============================================================================
// Main filters view (summary rows)
// ============================================================================

function MainFiltersView({
  sortLabel,
  categorySummary,
  storeSummary,
  brandSummaryText,
  activeFilterCount,
  onlyDiscounted,
  onToggleDiscounted,
  onViewChange,
  adminFilters,
}: {
  sortLabel: string
  categorySummary: string
  storeSummary: string
  brandSummaryText: string
  activeFilterCount: number
  onlyDiscounted: boolean
  onToggleDiscounted: () => void
  onViewChange: (view: DrawerView) => void
  adminFilters: ReactNode
}) {
  const t = useTranslations("products.showcase")
  const canAccessAdmin = useCanAccessAdmin()
  const [adminOpen, setAdminOpen] = useState(false)

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center justify-between px-4 pb-2">
        <h2 className="text-lg font-semibold">{t("mobile.filtersAndSortTitle")}</h2>
        {activeFilterCount > 0 && (
          <span className="text-foreground bg-accent dark:bg-primary/20 rounded-full px-1.5 py-0.5 text-xs font-medium">
            {t("filters.active", { count: activeFilterCount })}
          </span>
        )}
      </div>
      <div className="no-scrollbar flex min-h-0 flex-1 flex-col overflow-y-auto border-t px-4">
        <FilterSummaryRow
          label={t("filters.category")}
          value={categorySummary}
          onClick={() => onViewChange("categories")}
        />
        <FilterSummaryRow label={t("filters.sortBy")} value={sortLabel} onClick={() => onViewChange("sort")} />
        <FilterSummaryRow label={t("filters.store")} value={storeSummary} onClick={() => onViewChange("stores")} />
        <FilterSummaryRow label={t("filters.brand")} value={brandSummaryText} onClick={() => onViewChange("brand")} />
        <div className={cn("flex min-h-14 items-center justify-between gap-3", canAccessAdmin && "border-b")}>
          <Label htmlFor="mobile-on-promotion" className="flex flex-1 items-center gap-2 py-4 text-sm font-semibold">
            <BadgePercentIcon className="size-4" />
            {t("filters.discounted")}
          </Label>
          <Switch id="mobile-on-promotion" checked={onlyDiscounted} onCheckedChange={onToggleDiscounted} />
        </div>

        {canAccessAdmin && (
          <div>
            <button
              type="button"
              onClick={() => setAdminOpen((v) => !v)}
              aria-expanded={adminOpen}
              className="flex w-full items-center justify-between py-4"
            >
              <span className="text-sm font-semibold">{t("filters.admin.title")}</span>
              <ChevronDownIcon
                className={cn("text-muted-foreground h-4 w-4 transition-transform", adminOpen && "rotate-180")}
              />
            </button>
            {adminOpen && <div className="pb-4">{adminFilters}</div>}
          </div>
        )}
      </div>
    </div>
  )
}

// ============================================================================
// Sort Picker sub-view
// ============================================================================

function MobileSortPickerView({
  currentSort,
  onSelect,
  onBack,
}: {
  currentSort: SortByType
  onSelect: (sort: SortByType) => void
  onBack: () => void
}) {
  const t = useTranslations("products.showcase")

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <SubViewHeader title={t("filters.sortBy")} onBack={onBack} />
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain px-4">
        <RadioGroup value={currentSort} onValueChange={(v) => onSelect(v as SortByType)} className="gap-0">
          {SORT_OPTIONS_GROUPS.map((group, gi) => (
            <div key={group.label} className={cn(gi > 0 && "border-border mt-2 border-t pt-2")}>
              <span className="text-muted-foreground mb-1.5 block text-[11px] font-medium tracking-wider uppercase">
                {group.label}
              </span>
              {group.options.map((option) => (
                <label
                  key={option.value}
                  className={cn(
                    "hover:bg-accent flex cursor-pointer items-center gap-3 rounded-md px-2.5 py-2.5 transition-colors",
                    currentSort === option.value && "bg-accent dark:bg-primary/20",
                  )}
                >
                  <option.icon className="text-muted-foreground h-4 w-4 shrink-0" />
                  <span className="flex-1 text-[15px]">{option.label}</span>
                  <RadioGroupItem value={option.value} className="shrink-0" />
                </label>
              ))}
            </div>
          ))}
        </RadioGroup>
      </div>
    </div>
  )
}

function MobileBrandFilterView({
  brand,
  onChange,
  onBack,
}: {
  brand: string
  onChange: (value: string) => void
  onBack: () => void
}) {
  const t = useTranslations("products.showcase")
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <SubViewHeader title={t("filters.brand")} onBack={onBack} />
      <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto overscroll-contain px-4 pb-4">
        <Label htmlFor="mobile-brand-filter" className="text-muted-foreground text-xs font-medium">
          {t("mobile.brandExactLabel")}
        </Label>
        <Input
          id="mobile-brand-filter"
          placeholder={t("mobile.brandMobilePlaceholder")}
          value={brand}
          onChange={(e) => onChange(e.target.value)}
          className="text-base"
        />
      </div>
    </div>
  )
}

// ============================================================================
// Store Picker sub-view
// ============================================================================

const STORE_IDS = [SupermarketChain.Continente, SupermarketChain.Auchan, SupermarketChain.PingoDoce] as const

function MobileStorePickerView({
  selectedOrigins,
  onSetOrigins,
  onBack,
}: {
  selectedOrigins: number[]
  onSetOrigins: (originIds: number[]) => void
  onBack: () => void
}) {
  const t = useTranslations("products.showcase")
  const groupValue =
    selectedOrigins.length === 0 ? "all" : selectedOrigins.length === 1 ? String(selectedOrigins[0]!) : ""
  const multiFromDesktop = selectedOrigins.length > 1

  const rowClass = (active: boolean) =>
    cn(
      "hover:bg-accent flex w-full cursor-pointer items-center gap-3 rounded-md px-2.5 py-3 transition-colors",
      active && "bg-accent dark:bg-primary/20",
    )

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center gap-3 px-4 pb-4">
        <button
          type="button"
          onClick={onBack}
          className="active:bg-accent -ml-1 flex h-8 w-8 items-center justify-center rounded-full"
          aria-label={t("mobile.goBackAria")}
        >
          <ChevronLeftIcon className="h-5 w-5" />
        </button>
        <h2 className="flex-1 text-lg font-semibold">{t("filters.store")}</h2>
      </div>
      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto overscroll-contain px-4 pb-4">
        {multiFromDesktop && <p className="text-muted-foreground text-xs leading-snug">{t("mobile.storeMultiHint")}</p>}
        <RadioGroup
          value={groupValue}
          onValueChange={(v) => {
            if (v === "all") onSetOrigins([])
            else onSetOrigins([Number(v)])
          }}
          className="flex flex-col gap-1"
          aria-label={t("mobile.storeFilterAria")}
        >
          <label className={rowClass(groupValue === "all")}>
            <StoreIcon className="text-muted-foreground h-4 w-4 shrink-0" aria-hidden />
            <span className="flex-1 text-[15px]">{t("filters.allStores")}</span>
            <RadioGroupItem value="all" className="shrink-0" />
          </label>
          {STORE_IDS.map((id) => (
            <label
              key={id}
              className={rowClass(groupValue === String(id))}
              aria-label={getSupermarketChainName(id) ?? undefined}
            >
              <span className="flex min-h-6 min-w-0 flex-1 items-center">
                <SupermarketChainBadge
                  originId={id}
                  variant="logo"
                  className="h-6! max-h-6 w-auto max-w-[min(12rem,60vw)] object-contain object-left"
                />
              </span>
              <RadioGroupItem value={String(id)} className="shrink-0" />
            </label>
          ))}
        </RadioGroup>
      </div>
    </div>
  )
}

// ============================================================================
// Mobile Category Picker (full-screen drill-down)
// ============================================================================

function MobileCategoryPickerView({
  categories,
  flatCategories,
  selectedCategorySlug,
  onSelect,
  onBack,
}: {
  categories: CanonicalCategory[]
  flatCategories: FlatCategory[]
  selectedCategorySlug: string
  onSelect: (slug: string) => void
  onBack: () => void
}) {
  const t = useTranslations("products.showcase")
  const [navStack, setNavStack] = useState<CanonicalCategory[]>([])
  const [searchQuery, setSearchQuery] = useState("")
  const listRef = useRef<HTMLDivElement>(null)

  const selectedId = parseCategoryId(selectedCategorySlug)
  const selectedCat = flatCategories.find((c) => c.id === selectedId)

  const currentParent = navStack[navStack.length - 1] ?? null
  const currentItems = currentParent?.children ?? categories
  const title = currentParent?.name ?? t("filters.categoriesHeading")

  const handleDrillDown = (cat: CanonicalCategory) => {
    setNavStack((prev) => [...prev, cat])
    listRef.current?.scrollTo({ top: 0 })
  }

  const handleGoBack = () => {
    if (navStack.length > 0) {
      setNavStack((prev) => prev.slice(0, -1))
      listRef.current?.scrollTo({ top: 0 })
    } else {
      onBack()
    }
  }

  const handleSelect = (cat: { id: number; name: string } | null) => {
    if (!cat) {
      onSelect("")
      return
    }
    const slug = toCategorySlug(cat.id, cat.name)
    onSelect(cat.id === selectedId ? "" : slug)
  }

  const isSearching = searchQuery.length > 1
  const searchResults = isSearching
    ? flatCategories.filter((c) => {
        const normalize = (s: string) =>
          s
            .toLowerCase()
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
        return normalize(c.breadcrumb).includes(normalize(searchQuery))
      })
    : []

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <SubViewHeader title={title} onBack={handleGoBack} />

      {/* Search */}
      <div className="px-4 pb-3">
        <div className="relative">
          <SearchIcon className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2" />
          <Input
            type="search"
            placeholder={t("mobile.categorySearchPlaceholder")}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9"
            inputMode="search"
            autoComplete="off"
          />
        </div>
      </div>

      {/* Current selection banner */}
      {selectedCat && !isSearching && (
        <div className="bg-primary/10 dark:bg-primary/15 mx-4 mb-3 flex items-center justify-between rounded-lg px-3 py-2">
          <span className="text-xs">
            <span className="text-muted-foreground">{t("mobile.categorySelectedLabel")} </span>
            <span className="font-medium">{selectedCat.breadcrumb}</span>
          </span>
          <button
            type="button"
            onClick={() => handleSelect(null)}
            className="text-muted-foreground ml-2 text-xs font-medium hover:underline"
          >
            {t("filters.clear")}
          </button>
        </div>
      )}

      {/* Category list */}
      <div ref={listRef} className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain">
        {isSearching ? (
          searchResults.length === 0 ? (
            <p className="text-muted-foreground px-4 py-8 text-center text-sm">{t("mobile.categoryEmptySearch")}</p>
          ) : (
            searchResults.map((cat) => {
              const crumbPrefix = cat.breadcrumb.split(" > ").slice(0, -1).join(BREADCRUMB_DISPLAY_SEP)
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => onSelect(cat.id === selectedId ? "" : cat.slug)}
                  className={cn(
                    "active:bg-accent hover:bg-accent flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors",
                    cat.id === selectedId && "bg-accent dark:bg-primary/20",
                  )}
                >
                  <CircleCheckIcon
                    className={cn("h-4 w-4 shrink-0", cat.id === selectedId ? "text-primary" : "text-transparent")}
                  />
                  <span className="flex-1 text-[15px]">
                    {cat.level === 1 ? (
                      <span className="font-medium">{cat.name}</span>
                    ) : (
                      <span>
                        <span className="text-muted-foreground text-xs">
                          {crumbPrefix}
                          {BREADCRUMB_DISPLAY_SEP}
                        </span>
                        <span className="font-medium">{cat.name}</span>
                      </span>
                    )}
                  </span>
                </button>
              )
            })
          )
        ) : (
          <>
            {/* Root: "All categories" / Drilled: "All in [parent]" */}
            {(() => {
              const allRowSelected =
                (!selectedId && !currentParent) || (!!currentParent && currentParent.id === selectedId)
              return (
                <button
                  type="button"
                  onClick={() => handleSelect(currentParent)}
                  aria-current={allRowSelected ? "true" : undefined}
                  className={cn(
                    "active:bg-accent hover:bg-accent flex w-full items-center gap-3 border-b px-4 py-3.5 text-left transition-colors",
                    allRowSelected && "bg-accent dark:bg-primary/20",
                  )}
                >
                  <CircleCheckIcon
                    className={cn("h-4 w-4 shrink-0", allRowSelected ? "text-primary" : "text-transparent")}
                  />
                  <span className="flex flex-1 flex-col items-start gap-0.5 text-left">
                    <span className={cn("text-[15px] font-medium", allRowSelected && "text-foreground")}>
                      {currentParent
                        ? t("mobile.categoryAllIn", { name: currentParent.name })
                        : t("mobile.categoryAll")}
                    </span>
                    {allRowSelected && !currentParent && (
                      <span className="text-muted-foreground text-xs font-normal">{t("mobile.categoryNoFilter")}</span>
                    )}
                  </span>
                </button>
              )
            })()}

            {currentItems.map((cat) => {
              const hasChildren = (cat.children?.length ?? 0) > 0
              const containsSelected = selectedId ? categoryContainsId(cat, selectedId) : false
              const isExactMatch = cat.id === selectedId

              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => (hasChildren ? handleDrillDown(cat) : handleSelect(cat))}
                  className={cn(
                    "active:bg-accent hover:bg-accent flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors",
                    isExactMatch && "bg-accent dark:bg-primary/20",
                  )}
                >
                  {isExactMatch ? (
                    <CircleCheckIcon className="text-primary h-4 w-4 shrink-0" />
                  ) : containsSelected ? (
                    <div className="flex h-4 w-4 shrink-0 items-center justify-center">
                      <div className="bg-primary h-1.5 w-1.5 rounded-full" />
                    </div>
                  ) : (
                    <div className="h-4 w-4 shrink-0" />
                  )}
                  <span className="flex-1 text-[15px]">{cat.name}</span>
                  {hasChildren && (
                    <span className="text-muted-foreground flex items-center gap-1">
                      <span className="text-xs">{cat.children!.length}</span>
                      <ChevronRightIcon className="h-4 w-4" />
                    </span>
                  )}
                </button>
              )
            })}
          </>
        )}
      </div>
    </div>
  )
}
