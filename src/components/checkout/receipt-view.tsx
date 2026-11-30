import { CheckCircle2 } from "lucide-react"

import { ShopLogo } from "@/components/layout/shop-logo"
import { PAYMENT_LABEL, type Invoice } from "@/lib/checkout"
import { formatDay, formatMoney, formatTime } from "@/lib/format"
import { formatPhone } from "@/lib/phone"

/** The receipt shown after a payment (or for a booking that is already paid). */
export function ReceiptView({ invoice, note, footer, actions }: { invoice: Invoice; note?: string; footer?: string; actions: React.ReactNode }) {
  return (
    <section className="mx-auto flex w-full max-w-[440px] flex-col gap-4 rounded-xl border border-border bg-card p-6">
      <div className="flex flex-col items-center gap-2 text-center">
        <ShopLogo size={56} />
        <p className="text-[15px] font-bold">Joey&apos;s Pet Studio</p>
        <p className="flex items-center gap-1.5 text-[15px] font-semibold text-[#1E7A4C]">
          <CheckCircle2 className="size-5" /> Paid · {PAYMENT_LABEL[invoice.payment_method]}
        </p>
        <p className="text-[13px] text-muted-foreground">
          {formatDay(invoice.paid_at)}, {formatTime(invoice.paid_at)} · {invoice.customer.name} · {formatPhone(invoice.customer.phone_e164)}
        </p>
      </div>
      <ul className="flex flex-col border-t border-dashed border-border pt-3 text-[14px]">
        {[...invoice.invoice_lines]
          .sort((a, b) => (a.line_no ?? 0) - (b.line_no ?? 0))
          .map((l, i) => (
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
        {Number(invoice.discount) > 0 ? (
          <div className="flex justify-between">
            <dt className="text-muted-foreground">Member discount</dt>
            <dd className="tabular-nums">– {formatMoney(invoice.discount)}</dd>
          </div>
        ) : null}
        <div className="flex items-baseline justify-between pt-1">
          <dt className="text-[16px] font-bold">Total paid</dt>
          <dd className="text-[22px] font-bold tabular-nums">{formatMoney(invoice.total)}</dd>
        </div>
      </dl>
      {footer ? <p className="text-center text-[13px] text-muted-foreground">{footer}</p> : null}
      {note ? <p className="rounded-lg bg-muted px-3.5 py-2.5 text-center text-[13px] text-muted-foreground">{note}</p> : null}
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">{actions}</div>
    </section>
  )
}
