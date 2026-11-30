// What a printed or shared receipt shows, worked out once so the printout and the
// picture always match the receipt on screen (walk-ins, discounts, refunds included).

import { PAYMENT_LABEL, invoiceCustomerName, invoiceDiscounts, type Invoice } from "@/lib/checkout"
import { formatDay, formatLongDate, formatMoney, formatTime } from "@/lib/format"
import { phoneText } from "@/lib/phone"
import { refundStatus, refundedTotal } from "@/lib/refunds"

export type ReceiptShop = { name: string; phone: string; address: string; registration: string }

export type ReceiptData = {
  number: string
  /** "Sat 28 Nov 2026, 15:00" */
  when: string
  customer: string
  /** Pet name, or "" */
  pet: string
  /** Staff who took the payment, or "" */
  servedBy: string
  paidBy: string
  /** "Refunded" / "Partly refunded" / null */
  refundBadge: string | null
  lines: { no: number; text: string; amount: string }[]
  /** Subtotal, member discount, discount (10%) */
  sums: { label: string; amount: string }[]
  total: string
  refunds: { text: string; amount: string }[]
  afterRefunds: string | null
}

export function receiptData(inv: Invoice): ReceiptData {
  const d = invoiceDiscounts(inv)
  const refunded = refundedTotal(inv)
  const status = refundStatus(inv.total, refunded)
  const sums = [{ label: "Subtotal", amount: formatMoney(inv.subtotal) }]
  if (d.member > 0) sums.push({ label: "Member discount", amount: `– ${formatMoney(d.member)}` })
  if (d.extra > 0) sums.push({ label: d.extraText, amount: `– ${formatMoney(d.extra)}` })
  return {
    number: inv.invoice_no,
    when: `${formatDay(inv.paid_at)} ${formatLongDate(inv.paid_at).slice(-4)}, ${formatTime(inv.paid_at)}`,
    customer: [invoiceCustomerName(inv), phoneText(inv.customer.phone_e164)].filter(Boolean).join(" · "),
    pet: inv.booking?.pet?.name ?? "",
    servedBy: inv.staff?.name ?? "",
    paidBy: PAYMENT_LABEL[inv.payment_method],
    refundBadge: status === "full" ? "Refunded" : status === "partly" ? "Partly refunded" : null,
    lines: inv.invoice_lines.map((l, i) => ({
      no: i + 1,
      text: `${l.description}${Number(l.qty) !== 1 ? ` × ${Number(l.qty)}` : ""}`,
      amount: formatMoney(l.amount),
    })),
    sums,
    total: formatMoney(inv.total),
    refunds: inv.credit_notes.map((cn) => ({
      text: `${cn.credit_no} · ${formatDay(cn.refunded_at)} · ${PAYMENT_LABEL[cn.refund_method]}`,
      amount: `– ${formatMoney(cn.amount)}`,
    })),
    afterRefunds: inv.credit_notes.length ? formatMoney(Math.max(0, Number(inv.total) - refunded)) : null,
  }
}
