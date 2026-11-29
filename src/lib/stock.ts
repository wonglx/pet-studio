// Stock for the products the shop sells: batches with expiry dates, history,
// and the warnings (low, expiring soon, expired).
import { getSupabase } from "@/lib/supabase/client"
import { addDays } from "@/lib/time"

/** Warn about batches expiring within this many days. */
export const EXPIRY_WARNING_DAYS = 30

export type Batch = {
  id: string
  service_id: string
  qty_received: number
  qty_left: number
  expiry_date: string | null
  received_at: string
  note: string | null
}

export type StockMove = {
  id: string
  batch_id: string | null
  change: number
  reason: "received" | "sold" | "expired" | "damaged" | "adjusted"
  note: string | null
  created_at: string
  staff: { name: string } | null
}

export const MOVE_LABEL: Record<StockMove["reason"], string> = {
  received: "Received",
  sold: "Sold",
  expired: "Expired (written off)",
  damaged: "Damaged (written off)",
  adjusted: "Count corrected",
}

export type ProductRow = { id: string; name: string; price: number; active: boolean; min_stock: number }

export type ProductStock = {
  product: ProductRow
  batches: Batch[]
  /** Can be sold now: not expired */
  available: number
  /** Still on the shelf but past its expiry date */
  expiredQty: number
  /** Not expired, but expiring within EXPIRY_WARNING_DAYS */
  expiringSoonQty: number
  earliestExpiry: string | null
  status: "out" | "low" | "ok"
}

/** Work out stock levels and warnings for each product (today = Malaysia date). */
export function computeStock(products: ProductRow[], batches: Batch[], today: string): ProductStock[] {
  const soon = addDays(today, EXPIRY_WARNING_DAYS)
  return products.map((product) => {
    const mine = batches
      .filter((b) => b.service_id === product.id)
      .sort((a, b) => (a.expiry_date ?? "9999").localeCompare(b.expiry_date ?? "9999") || a.received_at.localeCompare(b.received_at))
    const onShelf = mine.filter((b) => b.qty_left > 0)
    const expired = onShelf.filter((b) => b.expiry_date && b.expiry_date < today)
    const sellable = onShelf.filter((b) => !b.expiry_date || b.expiry_date >= today)
    const available = sellable.reduce((s, b) => s + b.qty_left, 0)
    return {
      product,
      batches: mine,
      available,
      expiredQty: expired.reduce((s, b) => s + b.qty_left, 0),
      expiringSoonQty: sellable.filter((b) => b.expiry_date && b.expiry_date <= soon).reduce((s, b) => s + b.qty_left, 0),
      earliestExpiry: sellable.find((b) => b.expiry_date)?.expiry_date ?? null,
      status: available === 0 ? "out" : available < product.min_stock ? "low" : "ok",
    }
  })
}

/** Counts for the warning notice (active products only). */
export function stockWarnings(stock: ProductStock[]) {
  const active = stock.filter((s) => s.product.active)
  return {
    low: active.filter((s) => s.status !== "ok").length,
    expiringSoon: active.filter((s) => s.expiringSoonQty > 0).length,
    expired: active.filter((s) => s.expiredQty > 0).length,
  }
}

// ---- Reading and saving ------------------------------------------------------------

export async function listStock(today: string): Promise<ProductStock[]> {
  const supabase = getSupabase()
  const [products, batches] = await Promise.all([
    supabase.from("services").select("id, name, price, active, min_stock").eq("kind", "product").order("name"),
    supabase.from("stock_batches").select("id, service_id, qty_received, qty_left, expiry_date, received_at, note"),
  ])
  if (products.error) throw products.error
  if (batches.error) throw batches.error
  return computeStock((products.data ?? []) as ProductRow[], (batches.data ?? []) as Batch[], today)
}

/** Sellable count per product id (for Checkout). */
export async function listAvailable(today: string): Promise<Map<string, number>> {
  const stock = await listStock(today)
  return new Map(stock.map((s) => [s.product.id, s.available]))
}

export async function listMoves(serviceId: string): Promise<StockMove[]> {
  const { data, error } = await getSupabase()
    .from("stock_moves")
    .select("id, batch_id, change, reason, note, created_at, staff:created_by(name)")
    .eq("service_id", serviceId)
    .order("created_at", { ascending: false })
    .limit(30)
  if (error) throw error
  return (data ?? []) as unknown as StockMove[]
}

export async function receiveStock(serviceId: string, qty: number, expiry: string | null, note: string) {
  const { error } = await getSupabase().rpc("receive_stock", { p_service_id: serviceId, p_qty: qty, p_expiry: expiry, p_note: note })
  if (error) throw error
}

export async function adjustStock(batchId: string, newLeft: number, reason: "expired" | "damaged" | "adjusted", note: string) {
  const { error } = await getSupabase().rpc("adjust_stock", { p_batch_id: batchId, p_new_left: newLeft, p_reason: reason, p_note: note })
  if (error) throw error
}

export async function setMinStock(serviceId: string, minStock: number) {
  const { error } = await getSupabase().from("services").update({ min_stock: minStock }).eq("id", serviceId)
  if (error) throw error
}
