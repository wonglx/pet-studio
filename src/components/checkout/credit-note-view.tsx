"use client"

import { Undo2 } from "lucide-react"

import { ReceiptCard, ReceiptHeader, ReceiptRow, ReceiptRule } from "@/components/checkout/receipt-view"
import { useReceiptShop } from "@/components/checkout/use-receipt-shop"
import { PAYMENT_LABEL, invoiceCustomerName, type Invoice } from "@/lib/checkout"
import { formatDay, formatLongDate, formatMoney, formatTime } from "@/lib/format"
import { phoneText } from "@/lib/phone"
import { REFUND_REASON_LABEL, type CreditNote } from "@/lib/refunds"

/** A credit note: the refund document. The invoice it refunds stays as it was. Same layout as the receipt. */
export function CreditNoteView({ creditNote: cn, invoice, actions }: { creditNote: CreditNote; invoice: Invoice; actions: React.ReactNode }) {
  const shop = useReceiptShop()
  const lines = cn.credit_note_lines
  return (
    <ReceiptCard actions={actions}>
      <ReceiptHeader
        shop={shop}
        pill={
          <span className="inline-flex h-9 items-center gap-1.5 rounded-full bg-warn-soft px-4 text-[15px] font-semibold text-warn">
            <Undo2 className="size-4" strokeWidth={2.25} /> Refunded
          </span>
        }
      />

      <ReceiptRule />
      <div className="flex flex-col gap-2">
        <ReceiptRow label="Credit note no." value={cn.credit_no} />
        <ReceiptRow label="For receipt" value={invoice.invoice_no} />
        <ReceiptRow label="Date" value={`${formatDay(cn.refunded_at)} ${formatLongDate(cn.refunded_at).slice(-4)}, ${formatTime(cn.refunded_at)}`} />
        <ReceiptRow label="Customer" value={[invoiceCustomerName(invoice), phoneText(invoice.customer.phone_e164)].filter(Boolean).join(" · ")} />
        {invoice.booking?.pet?.name ? <ReceiptRow label="Pet" value={invoice.booking.pet.name} /> : null}
      </div>

      <ReceiptRule />
      <ul className="flex flex-col gap-2.5">
        {lines.map((l, i) => (
          <li key={i} className="flex items-baseline justify-between gap-4">
            <span className="font-semibold">
              {lines.length > 1 ? <span className="mr-1.5 font-normal tabular-nums text-muted-foreground">{i + 1}.</span> : null}
              {l.description}
              {Number(l.qty) !== 1 ? ` × ${Number(l.qty)}` : ""}
            </span>
            <span className="shrink-0 font-semibold tabular-nums">{formatMoney(l.amount)}</span>
          </li>
        ))}
      </ul>

      <ReceiptRule />
      <div className="flex flex-col gap-2">
        <div className="flex items-baseline justify-between gap-4">
          <span className="text-[18px] font-bold">Total refunded</span>
          <span className="text-[30px] leading-tight font-bold tabular-nums">{formatMoney(cn.amount)}</span>
        </div>
        <ReceiptRow label="Refunded by" value={PAYMENT_LABEL[cn.refund_method]} />
        <ReceiptRow label="Reason" value={REFUND_REASON_LABEL[cn.reason]} />
        {cn.note ? <ReceiptRow label="Note" value={cn.note} /> : null}
        {cn.restocked ? <p className="text-[13px] text-muted-foreground">Returned products were put back in stock.</p> : null}
      </div>

      <ReceiptRule />
      <p className="text-center text-muted-foreground">The original receipt {invoice.invoice_no} stays as it was.</p>
    </ReceiptCard>
  )
}
