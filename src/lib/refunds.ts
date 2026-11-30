// Refunds. An invoice is never changed or deleted: a refund is a separate
// CREDIT NOTE (CN-000001, …) that points at the invoice. Full or partial.
import type { Invoice, InvoiceLine, PaymentMethod } from "@/lib/checkout"
import { getSupabase } from "@/lib/supabase/client"

export type RefundReason = "service_issue" | "product_return" | "overcharged" | "customer_changed_mind" | "other"

export const REFUND_REASON_LABEL: Record<RefundReason, string> = {
  service_issue: "Not happy with service",
  product_return: "Product returned",
  overcharged: "Charged too much",
  customer_changed_mind: "Changed mind",
  other: "Other",
}

export type CreditNoteLine = { invoice_line_id: string | null; line_no: number; description: string; qty: number; amount: number }

export type CreditNote = {
  id: string
  credit_no: string
  amount: number
  refund_method: PaymentMethod
  reason: RefundReason
  note: string | null
  restocked: boolean
  refunded_at: string
  credit_note_lines: CreditNoteLine[]
}

const sen = (n: number) => Math.round(n * 100) / 100

/** Already refunded on this invoice. */
export function refundedTotal(inv: Pick<Invoice, "credit_notes">) {
  return sen((inv.credit_notes ?? []).reduce((s, cn) => s + Number(cn.amount), 0))
}

/** What can still be refunded on this invoice. */
export function refundLeft(inv: Pick<Invoice, "total" | "credit_notes">) {
  return Math.max(0, sen(Number(inv.total) - refundedTotal(inv)))
}

export type RefundStatus = "none" | "partly" | "full"

export function refundStatus(total: number, refunded: number): RefundStatus {
  if (refunded <= 0) return "none"
  return refunded >= Number(total) ? "full" : "partly"
}

/** How many of a line were already refunded. */
export function refundedQty(inv: Invoice, line: InvoiceLine) {
  return inv.credit_notes.flatMap((cn) => cn.credit_note_lines).filter((l) => l.invoice_line_id === line.id).reduce((s, l) => s + Number(l.qty), 0)
}

/** What the customer paid per RM 1 of list price (after member discount), as the database works it out. */
function paidRatio(inv: Invoice) {
  return Number(inv.subtotal) > 0 ? Number(inv.total) / Number(inv.subtotal) : 0
}

/** What a refund of these items gives back — the same sums the database makes. */
export function refundAmountForItems(inv: Invoice, picks: Map<string, number>) {
  const ratio = paidRatio(inv)
  let amount = 0
  let everything = true
  for (const line of inv.invoice_lines) {
    const pick = picks.get(line.id) ?? 0
    if (pick > 0) amount += sen(pick * Number(line.unit_price) * ratio)
    if (refundedQty(inv, line) + pick < Number(line.qty)) everything = false
  }
  const left = refundLeft(inv)
  // Refunding everything that is left: give back exactly what is left (no stray sen)
  return everything ? left : Math.min(sen(amount), left)
}

export async function recordRefund(input: {
  invoiceId: string
  /** invoice line id → how many to refund. Empty = refund an amount only. */
  items: Map<string, number>
  amount: number | null
  method: PaymentMethod
  reason: RefundReason
  note: string
  restock: boolean
}): Promise<string> {
  const lines = [...input.items].filter(([, qty]) => qty > 0).map(([invoice_line_id, qty]) => ({ invoice_line_id, qty }))
  const { data, error } = await getSupabase().rpc("record_refund", {
    p_invoice_id: input.invoiceId,
    p_lines: lines,
    p_amount: lines.length ? null : input.amount,
    p_refund_method: input.method,
    p_reason: input.reason,
    p_note: input.note,
    p_restock: input.restock,
  })
  if (error) throw error
  return data as string
}

export function refundErrorMessage(error: { code?: string; message?: string }) {
  if (error.code === "42501") {
    return error.message?.includes("owner") ? "Only the owner can record a refund." : "The iPad is locked. Unlock it with your PIN and try again."
  }
  if (error.code === "P0001" && error.message) return error.message + "."
  return "Could not record the refund. Check the internet connection and try again."
}
