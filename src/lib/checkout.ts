// Checkout: bill lines, member discount, recording a payment, receipts.
import type { MemberLevel } from "@/lib/customers"
import { getSupabase } from "@/lib/supabase/client"

export type PaymentMethod = "cash" | "card" | "duitnow_qr" | "tng"

export const PAYMENT_LABEL: Record<PaymentMethod, string> = {
  cash: "Cash",
  card: "Card",
  duitnow_qr: "DuitNow QR",
  tng: "Touch 'n Go",
}

/** One line on the bill. `key` lets the item cards show a blue check when added. */
export type BillLine = {
  key: string
  description: string
  qty: number
  unit_price: number
  /** Services come first on the bill and receipt, then products */
  kind: "service" | "product"
  /** The price-list item, so products can be taken out of stock */
  service_id?: string | null
}

/** Bill / receipt order: services first, then products (each group keeps its order). */
export function orderLines(lines: BillLine[]): BillLine[] {
  return [...lines.filter((l) => l.kind !== "product"), ...lines.filter((l) => l.kind === "product")]
}

export type Invoice = {
  id: string
  booking_id: string | null
  subtotal: number
  discount: number
  total: number
  payment_method: PaymentMethod
  paid_at: string
  customer: { id: string; name: string; phone_e164: string }
  invoice_lines: { line_no: number | null; description: string; qty: number; unit_price: number; amount: number }[]
}

/** Money rounded to sen, as the database does. */
const sen = (n: number) => Math.round(n * 100) / 100

export function lineAmount(l: Pick<BillLine, "qty" | "unit_price">) {
  return sen(l.qty * l.unit_price)
}

/** Subtotal, member discount and total — the same sums the database makes. */
export function billTotals(lines: BillLine[], discountPercent: number) {
  const subtotal = sen(lines.reduce((s, l) => s + lineAmount(l), 0))
  const discount = sen((subtotal * discountPercent) / 100)
  return { subtotal, discount, total: sen(subtotal - discount) }
}

/** Member discount % per level from Settings, e.g. { vip: 5, vvip: 10 }. */
export async function getMemberDiscounts(): Promise<Record<MemberLevel, number>> {
  const { data } = await getSupabase().from("settings").select("value").eq("key", "member_discounts").maybeSingle()
  const v = (data?.value ?? {}) as Partial<Record<MemberLevel, number>>
  return { none: 0, vip: Number(v.vip ?? 0), vvip: Number(v.vvip ?? 0) }
}

const INVOICE_SELECT =
  "id, booking_id, subtotal, discount, total, payment_method, paid_at, " +
  "customer:customer_id(id, name, phone_e164), invoice_lines(line_no, description, qty, unit_price, amount)"

export async function getInvoice(id: string): Promise<Invoice | null> {
  const { data, error } = await getSupabase().from("invoices").select(INVOICE_SELECT).eq("id", id).maybeSingle()
  if (error) throw error
  return data as unknown as Invoice | null
}

/** The invoice of a booking, if it is already paid. */
export async function getBookingInvoice(bookingId: string): Promise<Invoice | null> {
  const { data, error } = await getSupabase().from("invoices").select(INVOICE_SELECT).eq("booking_id", bookingId).maybeSingle()
  if (error) throw error
  return data as unknown as Invoice | null
}

/** Record that the customer paid. Returns the new invoice id. */
export async function recordPayment(input: {
  bookingId: string | null
  customerId: string
  lines: BillLine[]
  method: PaymentMethod
  sendReceipt: boolean
}): Promise<string> {
  const { data, error } = await getSupabase().rpc("record_payment", {
    p_booking_id: input.bookingId,
    p_customer_id: input.customerId,
    // Sent in bill order, so the receipt is numbered services first, then products
    p_lines: orderLines(input.lines).map(({ description, qty, unit_price, service_id }) => ({ description, qty, unit_price, service_id: service_id ?? null })),
    p_payment_method: input.method,
    p_send_receipt: input.sendReceipt,
  })
  if (error) throw error
  return data as string
}

export function paymentErrorMessage(error: { code?: string; message?: string }) {
  if (error.code === "42501") return "The iPad is locked. Unlock it with your PIN and try again."
  if (error.code === "P0001" && error.message) return error.message + "."
  return "Could not record the payment. Check the internet connection and try again."
}
