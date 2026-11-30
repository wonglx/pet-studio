import { Undo2 } from "lucide-react"

import { ShopLogo } from "@/components/layout/shop-logo"
import { PAYMENT_LABEL, invoiceCustomerName, type Invoice } from "@/lib/checkout"
import { formatDay, formatMoney, formatTime } from "@/lib/format"
import { phoneText } from "@/lib/phone"
import { REFUND_REASON_LABEL, type CreditNote } from "@/lib/refunds"

/** A credit note: the refund document. The invoice it refunds stays as it was. */
export function CreditNoteView({ creditNote: cn, invoice, actions }: { creditNote: CreditNote; invoice: Invoice; actions: React.ReactNode }) {
  return (
    <section className="mx-auto flex w-full max-w-[440px] flex-col gap-4 rounded-xl border border-border bg-card p-6">
      <div className="flex flex-col items-center gap-2 text-center">
        <ShopLogo size={56} />
        <p className="text-[15px] font-bold">Joey&apos;s Pet Studio</p>
        <p className="text-[13px] font-semibold tabular-nums text-muted-foreground">
          Credit note {cn.credit_no} · for invoice {invoice.invoice_no}
        </p>
        <p className="flex items-center gap-1.5 text-[15px] font-semibold text-warn">
          <Undo2 className="size-5" /> Refunded · {PAYMENT_LABEL[cn.refund_method]}
        </p>
        <p className="text-[13px] text-muted-foreground">
          {formatDay(cn.refunded_at)}, {formatTime(cn.refunded_at)} · {[invoiceCustomerName(invoice), phoneText(invoice.customer.phone_e164)].filter(Boolean).join(" · ")}
        </p>
      </div>
      <ul className="flex flex-col border-t border-dashed border-border pt-3 text-[14px]">
        {cn.credit_note_lines.map((l, i) => (
          <li key={i} className="flex justify-between gap-3 py-1">
            <span>
              <span className="mr-1.5 tabular-nums text-muted-foreground">{i + 1}.</span>
              {l.description}
              {Number(l.qty) !== 1 ? ` × ${Number(l.qty)}` : ""}
            </span>
            <span className="tabular-nums">{formatMoney(l.amount)}</span>
          </li>
        ))}
      </ul>
      <div className="flex items-baseline justify-between border-t border-dashed border-border pt-3">
        <span className="text-[16px] font-bold">Total refunded</span>
        <span className="text-[22px] font-bold tabular-nums">{formatMoney(cn.amount)}</span>
      </div>
      <p className="text-[13px] text-muted-foreground">
        Reason: {REFUND_REASON_LABEL[cn.reason]}
        {cn.note ? ` · ${cn.note}` : ""}
        {cn.restocked ? " · Returned products put back in stock" : ""}
      </p>
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">{actions}</div>
    </section>
  )
}
