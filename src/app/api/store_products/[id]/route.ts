import { NextResponse } from "next/server"
import { getProductDetail } from "@/lib/queries/product-detail"

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!/^\d+$/.test(id)) return NextResponse.json({ error: "Invalid product ID" }, { status: 400 })
  try {
    const data = await getProductDetail(id)
    if (!data) return NextResponse.json({ error: "Product not found" }, { status: 404 })
    return NextResponse.json(data, { headers: { "Cache-Control": "private, no-store" } })
  } catch (error) {
    console.error("[product detail]", error)
    return NextResponse.json({ error: "Could not load product" }, { status: 500 })
  }
}
