"use client"

import { useEffect } from "react"
import { saveCatalogPage } from "../../public/offline-store.js"
import type { StoreProduct } from "@/types"

export function rememberCatalogPage(products: StoreProduct[]) {
  if (products.length) {
    void saveCatalogPage(products).catch((error) => console.warn("[offline] Could not save catalog page", error))
  }
}

export function useSaveCatalogPage(products: StoreProduct[]) {
  useEffect(() => rememberCatalogPage(products), [products])
}
