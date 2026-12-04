// Checkout: bill lines, member discount, recording a payment, receipts.
import type { MemberLevel } from "@/lib/customers"
import type { CreditNote } from "@/lib/refunds"
import { formatMoney } from "@/lib/format"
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

export type InvoiceLine = {
  id: string
  line_no: number | null
  description: string
  qty: number
  unit_price: number
  amount: number
  service_id: string | null
  /** Products can be put back into stock when refunded */
  service: { kind: string } | null
}

export type Invoice = {
  id: string
  /** INV-000123: never changes, even after a refund */
  invoice_no: string
  booking_id: string | null
  subtotal: number
  /** Whole discount: member discount + extra discount */
  discount: number
  /** Discount given at the counter (part of `discount`) */
  extra_discount: number
  /** How it was given, e.g. "10%" (null for a ringgit amount) */
  extra_discount_label: string | null
  total: number
  payment_method: PaymentMethod
  paid_at: string
  /** Walk-ins without a phone point at the shared "Walk-in" customer (no phone) */
  customer: { id: string; name: string; phone_e164: string | null }
  /** Name typed for a walk-in, if any */
  walkin_name: string | null
  invoice_lines: InvoiceLine[]
  /** Refunds of this invoice (credit notes), oldest first */
  credit_notes: CreditNote[]
  /** Who took the payment */
  staff: { name: string } | null
  booking: { pet: { name: string } | null } | null
}

/** Who a receipt is for: the customer, or "Ali (walk-in)" / "Walk-in". */
export function invoiceCustomerName(inv: { customer: { name: string }; walkin_name: string | null }): string {
  return inv.walkin_name ? `${inv.walkin_name} (walk-in)` : inv.customer.name
}

/** Money rounded to sen, as the database does. */
const sen = (n: number) => Math.round(n * 100) / 100

export function lineAmount(l: Pick<BillLine, "qty" | "unit_price">) {
  return sen(l.qty * l.unit_price)
}

/** Discount given at the counter: a % (of the bill after the member discount) or a ringgit amount. */
export type ExtraDiscount = { kind: "percent" | "amount"; value: number }

/** "10%" or "RM 5.00": how an extra discount is shown on the bill. */
export function extraDiscountLabel(d: ExtraDiscount) {
  return d.kind === "percent" ? `${d.value}%` : formatMoney(d.value)
}

/** Subtotal, member discount, extra discount and total — the same sums the database makes. */
export function billTotals(lines: BillLine[], discountPercent: number, extra?: ExtraDiscount | null) {
  const subtotal = sen(lines.reduce((s, l) => s + lineAmount(l), 0))
  const discount = sen((subtotal * discountPercent) / 100)
  const left = sen(subtotal - discount)
  const extraOff = !extra ? 0 : extra.kind === "percent" ? sen((left * extra.value) / 100) : Math.min(sen(extra.value), left)
  return { subtotal, discount, extra: extraOff, total: sen(left - extraOff) }
}

/** Discount lines on a receipt: member part and counter part (invoice.discount is both together). */
export function invoiceDiscounts(inv: Pick<Invoice, "discount" | "extra_discount" | "extra_discount_label">) {
  const extra = Number(inv.extra_discount ?? 0)
  const member = sen(Number(inv.discount) - extra)
  return {
    member,
    extra,
    extraText: inv.extra_discount_label ? `Discount (${inv.extra_discount_label})` : "Discount",
  }
}

/** Member discount % per level from Settings, e.g. { vip: 5, vvip: 10 }. */
export async function getMemberDiscounts(): Promise<Record<MemberLevel, number>> {
  const { data } = await getSupabase().from("settings").select("value").eq("key", "member_discounts").maybeSingle()
  const v = (data?.value ?? {}) as Partial<Record<MemberLevel, number>>
  return { none: 0, vip: Number(v.vip ?? 0), vvip: Number(v.vvip ?? 0) }
}

const INVOICE_SELECT =
  "id, invoice_no, booking_id, subtotal, discount, extra_discount, extra_discount_label, total, payment_method, paid_at, walkin_name, " +
  "customer:customer_id(id, name, phone_e164), invoice_lines(id, line_no, description, qty, unit_price, amount, service_id, service:service_id(kind)), " +
  "credit_notes!credit_notes_invoice_id_fkey(id, credit_no, amount, refund_method, reason, note, restocked, refunded_at, " +
  "credit_note_lines(invoice_line_id, line_no, description, qty, amount)), " +
  "booking:booking_id(pet:pet_id(name)), staff:created_by(name)"

/** Lines in receipt order, and refunds oldest first. */
function tidy(inv: Invoice | null): Invoice | null {
  if (!inv) return null
  return {
    ...inv,
    invoice_lines: [...inv.invoice_lines].sort((a, b) => (a.line_no ?? 0) - (b.line_no ?? 0)),
    credit_notes: [...(inv.credit_notes ?? [])]
      .sort((a, b) => a.credit_no.localeCompare(b.credit_no))
      .map((cn) => ({ ...cn, credit_note_lines: [...cn.credit_note_lines].sort((a, b) => a.line_no - b.line_no) })),
  }
}

export async function getInvoice(id: string): Promise<Invoice | null> {
  const { data, error } = await getSupabase().from("invoices").select(INVOICE_SELECT).eq("id", id).maybeSingle()
  if (error) throw error
  return tidy(data as unknown as Invoice | null)
}

/** The latest invoice of a booking, if it is already paid. (A hotel stay made longer after paying has a second one.) */
export async function getBookingInvoice(bookingId: string): Promise<Invoice | null> {
  const { data, error } = await getSupabase()
    .from("invoices")
    .select(INVOICE_SELECT)
    .eq("booking_id", bookingId)
    .order("paid_at", { ascending: false })
    .limit(1)
    .maybeSingle()
  if (error) throw error
  return tidy(data as unknown as Invoice | null)
}

/** A row in "Past receipts". */
export type InvoiceSummary = {
  id: string
  invoice_no: string
  total: number
  paid_at: string
  payment_method: PaymentMethod
  customer: { name: string; phone_e164: string | null }
  walkin_name: string | null
  credit_notes: { amount: number }[]
}

/** The latest receipts, newest first. `search`: a receipt number ("123", "INV-000123"), a name or a phone number. */
export async function listRecentInvoices(search = "", limit = 60): Promise<InvoiceSummary[]> {
  const text = search.trim()
  const byNumber = /^(inv-?)?\d+$/i.test(text) && !/^0\d{6,}$/.test(text)
  const byCustomer = text !== "" && !byNumber
  let q = getSupabase()
    .from("invoices")
    .select(
      `id, invoice_no, total, paid_at, payment_method, walkin_name, customer:customer_id${byCustomer ? "!inner" : ""}(name, phone_e164), credit_notes!credit_notes_invoice_id_fkey(amount)`
    )
    .order("invoice_no", { ascending: false })
    .limit(limit)
  if (byNumber) q = q.like("invoice_no", `%${text.replace(/\D/g, "")}%`)
  if (byCustomer) {
    // Phones are saved as +60123456789: "012-345 6789" → "123456789"
    const digits = text.replace(/\D/g, "").replace(/^0/, "")
    const name = text.replace(/[,()*%\\]/g, " ").trim()
    const filters = [`name.ilike.*${name}*`]
    if (digits.length >= 3) filters.push(`phone_e164.like.*${digits}*`)
    q = q.or(filters.join(","), { referencedTable: "customer" })
  }
  const { data, error } = await q
  if (error) throw error
  return (data ?? []) as unknown as InvoiceSummary[]
}

/** Record that the customer paid. Returns the new invoice id. */
export async function recordPayment(input: {
  bookingId: string | null
  /** null = walk-in */
  customerId: string | null
  lines: BillLine[]
  method: PaymentMethod
  sendReceipt: boolean
  /** Walk-in only: optional name, and phone (E.164) to save them as a customer */
  walkinName?: string | null
  walkinPhone?: string | null
  /** Discount given at the counter */
  extra?: ExtraDiscount | null
}): Promise<string> {
  const { data, error } = await getSupabase().rpc("record_payment", {
    p_booking_id: input.bookingId,
    p_customer_id: input.customerId,
    // Sent in bill order, so the receipt is numbered services first, then products
    p_lines: orderLines(input.lines).map(({ description, qty, unit_price, service_id }) => ({ description, qty, unit_price, service_id: service_id ?? null })),
    p_payment_method: input.method,
    p_send_receipt: input.sendReceipt,
    p_walkin_name: input.walkinName ?? null,
    p_walkin_phone: input.walkinPhone ?? null,
    p_extra_percent: input.extra?.kind === "percent" ? input.extra.value : null,
    p_extra_amount: input.extra?.kind === "amount" ? input.extra.value : null,
  })
  if (error) throw error
  return data as string
}

export function paymentErrorMessage(error: { code?: string; message?: string }) {
  if (error.code === "42501") return "The iPad is locked. Unlock it with your PIN and try again."
  if (error.code === "P0001" && error.message) return error.message + "."
  return "Could not record the payment. Check the internet connection and try again."
}
