import { CheckCircle2 } from "lucide-react"

import { ShopLogo } from "@/components/layout/shop-logo"
import { PAYMENT_LABEL, invoiceCustomerName, invoiceDiscounts, type Invoice } from "@/lib/checkout"
import { formatDay, formatMoney, formatTime } from "@/lib/format"
import { phoneText } from "@/lib/phone"
import { refundStatus, refundedTotal } from "@/lib/refunds"

/** The receipt shown after a payment (or for a booking that is already paid). */
export function ReceiptView({
  invoice,
  note,
  footer,
  actions,
  onOpenCreditNote,
}: {
  invoice: Invoice
  note?: string
  footer?: string
  actions: React.ReactNode
  /** Tap a refund line to see its credit note */
  onOpenCreditNote?: (creditNoteId: string) => void
}) {
  const discounts = invoiceDiscounts(invoice)
  const refunded = refundedTotal(invoice)
  const status = refundStatus(invoice.total, refunded)
  return (
    <section className="mx-auto flex w-full max-w-[440px] flex-col gap-4 rounded-xl border border-border bg-card p-6">
      <div className="flex flex-col items-center gap-2 text-center">
        <ShopLogo size={56} />
        <p className="text-[15px] font-bold">Joey&apos;s Pet Studio</p>
        <p className="text-[13px] font-semibold tabular-nums text-muted-foreground">Invoice {invoice.invoice_no}</p>
        <p className="flex items-center gap-1.5 text-[15px] font-semibold text-success-ink">
          <CheckCircle2 className="size-5" /> Paid · {PAYMENT_LABEL[invoice.payment_method]}
        </p>
        {status !== "none" ? (
          <p className="rounded-full bg-warn-soft px-3 py-1 text-[12px] font-semibold text-warn">
            {status === "full" ? "Refunded" : "Partly refunded"}
          </p>
        ) : null}
        <p className="text-[13px] text-muted-foreground">
          {formatDay(invoice.paid_at)}, {formatTime(invoice.paid_at)} · {[invoiceCustomerName(invoice), phoneText(invoice.customer.phone_e164)].filter(Boolean).join(" · ")}
        </p>
      </div>
      <ul className="flex flex-col border-t border-dashed border-border pt-3 text-[14px]">
        {invoice.invoice_lines.map((l, i) => (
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
      <dl className="flex flex-col gap-1 border-t border-dashed border-border pt-3 text-[14px]">
        <div className="flex justify-between">
          <dt className="text-muted-foreground">Subtotal</dt>
          <dd className="tabular-nums">{formatMoney(invoice.subtotal)}</dd>
        </div>
        {discounts.member > 0 ? (
          <div className="flex justify-between">
            <dt className="text-muted-foreground">Member discount</dt>
            <dd className="tabular-nums">– {formatMoney(discounts.member)}</dd>
          </div>
        ) : null}
        {discounts.extra > 0 ? (
          <div className="flex justify-between">
            <dt className="text-muted-foreground">{discounts.extraText}</dt>
            <dd className="tabular-nums">– {formatMoney(discounts.extra)}</dd>
          </div>
        ) : null}
        <div className="flex items-baseline justify-between pt-1">
          <dt className="text-[16px] font-bold">Total paid</dt>
          <dd className="text-[22px] font-bold tabular-nums">{formatMoney(invoice.total)}</dd>
        </div>
      </dl>
      {invoice.credit_notes.length > 0 ? (
        <div className="flex flex-col gap-1 border-t border-dashed border-border pt-3 text-[14px]">
          <p className="section-label">Refunds</p>
          <ul className="flex flex-col">
            {invoice.credit_notes.map((cn) => {
              const row = (
                <>
                  <span className="min-w-0 text-left">
                    <span className="font-semibold tabular-nums">{cn.credit_no}</span>
                    <span className="text-muted-foreground">
                      {" "}
                      · {formatDay(cn.refunded_at)} · {PAYMENT_LABEL[cn.refund_method]}
                    </span>
                  </span>
                  <span className="shrink-0 tabular-nums">– {formatMoney(cn.amount)}</span>
                </>
              )
              return (
                <li key={cn.id}>
                  {onOpenCreditNote ? (
                    <button
                      type="button"
                      onClick={() => onOpenCreditNote(cn.id)}
                      className="flex min-h-11 w-full items-center justify-between gap-3 rounded-lg text-primary"
                    >
                      {row}
                    </button>
                  ) : (
                    <div className="flex justify-between gap-3 py-1">{row}</div>
                  )}
                </li>
              )
            })}
          </ul>
          <div className="flex items-baseline justify-between pt-1">
            <span className="font-bold">After refunds</span>
            <span className="text-[18px] font-bold tabular-nums">{formatMoney(Math.max(0, Number(invoice.total) - refunded))}</span>
          </div>
        </div>
      ) : null}
      {footer ? <p className="text-center text-[13px] text-muted-foreground">{footer}</p> : null}
      {note ? <p className="rounded-lg bg-muted px-3.5 py-2.5 text-center text-[13px] text-muted-foreground">{note}</p> : null}
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">{actions}</div>
    </section>
  )
}
