"use client"

import { Check } from "lucide-react"

import { useReceiptShop } from "@/components/checkout/use-receipt-shop"
import { ShopLogo } from "@/components/layout/shop-logo"
import type { Invoice } from "@/lib/checkout"
import { receiptData, type ReceiptShop } from "@/lib/receipt"
import { cn } from "@/lib/utils"

/** Dashed line between the parts of a receipt. */
export function ReceiptRule() {
  return <hr className="border-0 border-t border-dashed border-line-strong" />
}

/** Label on the left, value on the right. */
export function ReceiptRow({ label, value, className }: { label: React.ReactNode; value: React.ReactNode; className?: string }) {
  return (
    <div className={cn("flex items-baseline justify-between gap-4", className)}>
      <span className="text-muted-foreground">{label}</span>
      <span className="min-w-0 text-right tabular-nums">{value}</span>
    </div>
  )
}

/** Logo, shop name, registration no. and WhatsApp number, then a status pill. */
export function ReceiptHeader({ shop, pill }: { shop: ReceiptShop; pill: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-1 text-center">
      <span className="mb-2 rounded-full bg-accent-soft p-2">
        <ShopLogo size={88} className="border-0" />
      </span>
      <p className="text-[22px] font-bold tracking-tight">{shop.name}</p>
      {shop.registration ? <p className="text-[14px] text-muted-foreground">{shop.registration}</p> : null}
      {shop.phone ? <p className="text-[14px] text-muted-foreground">WhatsApp {shop.phone}</p> : null}
      <div className="mt-3 flex flex-wrap justify-center gap-2">{pill}</div>
    </div>
  )
}

/** The card a receipt or credit note sits on; buttons go underneath it. */
export function ReceiptCard({ children, actions }: { children: React.ReactNode; actions: React.ReactNode }) {
  return (
    <div className="mx-auto flex w-full max-w-[460px] flex-col gap-4">
      <section className="flex flex-col gap-5 rounded-xl border border-border bg-card px-6 py-7 text-[15px] sm:px-8">{children}</section>
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">{actions}</div>
    </div>
  )
}

/** The receipt shown after a payment (or for a booking that is already paid). Laid out like the lash studio receipt. */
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
  const shop = useReceiptShop()
  const data = receiptData(invoice)
  return (
    <ReceiptCard actions={actions}>
      <ReceiptHeader
        shop={shop}
        pill={
          <>
            <span className="inline-flex h-9 items-center gap-1.5 rounded-full bg-tag-mint px-4 text-[15px] font-semibold text-success-ink">
              <Check className="size-4" strokeWidth={2.5} /> Paid
            </span>
            {data.refundBadge ? (
              <span className="inline-flex h-9 items-center rounded-full bg-warn-soft px-4 text-[15px] font-semibold text-warn">{data.refundBadge}</span>
            ) : null}
          </>
        }
      />

      <ReceiptRule />
      <div className="flex flex-col gap-2">
        <ReceiptRow label="Receipt no." value={data.number} />
        <ReceiptRow label="Date" value={data.when} />
        <ReceiptRow label="Customer" value={data.customer} />
        {data.pet ? <ReceiptRow label="Pet" value={data.pet} /> : null}
        {data.servedBy ? <ReceiptRow label="Served by" value={data.servedBy} /> : null}
      </div>

      <ReceiptRule />
      <ul className="flex flex-col gap-2.5">
        {data.lines.map((l) => (
          <li key={l.no} className="flex items-baseline justify-between gap-4">
            <span className="font-semibold">
              {data.lines.length > 1 ? <span className="mr-1.5 font-normal tabular-nums text-muted-foreground">{l.no}.</span> : null}
              {l.text}
            </span>
            <span className="shrink-0 font-semibold tabular-nums">{l.amount}</span>
          </li>
        ))}
      </ul>

      <ReceiptRule />
      <div className="flex flex-col gap-2">
        {data.sums.map((s) => (
          <ReceiptRow key={s.label} label={s.label} value={s.amount} />
        ))}
        <div className="flex items-baseline justify-between gap-4 pt-2">
          <span className="text-[18px] font-bold">Total</span>
          <span className="text-[30px] leading-tight font-bold tabular-nums">{data.total}</span>
        </div>
        <ReceiptRow label="Paid by" value={data.paidBy} />
      </div>

      {invoice.credit_notes.length > 0 ? (
        <div className="flex flex-col gap-2">
          <p className="section-label">Refunds</p>
          <ul className="flex flex-col">
            {invoice.credit_notes.map((note, i) => {
              const row = data.refunds[i]
              const content = (
                <>
                  <span className={cn("min-w-0 text-left", onOpenCreditNote ? "text-foreground underline decoration-line-strong underline-offset-4" : "text-muted-foreground")}>
                    {row.text}
                  </span>
                  <span className="shrink-0 tabular-nums">{row.amount}</span>
                </>
              )
              return (
                <li key={note.id}>
                  {onOpenCreditNote ? (
                    <button type="button" onClick={() => onOpenCreditNote(note.id)} className="flex min-h-11 w-full items-center justify-between gap-3 rounded-lg">
                      {content}
                    </button>
                  ) : (
                    <div className="flex justify-between gap-3 py-1">{content}</div>
                  )}
                </li>
              )
            })}
          </ul>
          <div className="flex items-baseline justify-between gap-4">
            <span className="font-bold">After refunds</span>
            <span className="text-[18px] font-bold tabular-nums">{data.afterRefunds}</span>
          </div>
        </div>
      ) : null}

      <ReceiptRule />
      <p className="text-center text-muted-foreground">{footer || "Thank you for visiting!"}</p>
      {note ? <p className="rounded-lg bg-muted px-3.5 py-2.5 text-center text-[13px] text-muted-foreground">{note}</p> : null}
    </ReceiptCard>
  )
}
