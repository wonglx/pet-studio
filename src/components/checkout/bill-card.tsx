"use client"

import { AlertTriangle, Banknote, CreditCard, Minus, Plus, QrCode, Wallet, X } from "lucide-react"

import { FormError } from "@/components/common/field"
import { TagPill } from "@/components/common/tag-pill"
import { Button } from "@/components/ui/button"
import { MEMBER_LABEL, type MemberLevel } from "@/lib/customers"
import { PAYMENT_LABEL, billTotals, lineAmount, type BillLine, type PaymentMethod } from "@/lib/checkout"
import { formatMoney } from "@/lib/format"
import { formatPhone } from "@/lib/phone"
import { cn } from "@/lib/utils"

const METHOD_ICON = { cash: Banknote, card: CreditCard, duitnow_qr: QrCode, tng: Wallet } as const

export type BillCustomer = {
  id: string
  name: string
  phone_e164: string
  member_level: MemberLevel
  petName?: string
  allergies?: string | null
  behaviour?: string | null
}

/** Right side of Checkout: customer, lines, totals, payment method, receipt, Charge. */
export function BillCard({
  customer,
  onChangeCustomer,
  lines,
  onQty,
  onRemove,
  discountPercent,
  method,
  onMethod,
  sendReceipt,
  onSendReceipt,
  onCharge,
  busy,
  error,
  enabledMethods,
  maxQty,
}: {
  customer: BillCustomer | null
  onChangeCustomer?: () => void
  lines: BillLine[]
  onQty: (key: string, qty: number) => void
  onRemove: (key: string) => void
  discountPercent: number
  method: PaymentMethod | null
  onMethod: (m: PaymentMethod) => void
  sendReceipt: boolean
  onSendReceipt: (v: boolean) => void
  onCharge: () => void
  busy: boolean
  error: string | null
  /** Payment methods switched on in Settings (all if not given) */
  enabledMethods?: Record<PaymentMethod, boolean>
  /** Highest quantity allowed for a line (products: what's in stock) */
  maxQty?: (line: BillLine) => number | undefined
}) {
  const methods = (Object.keys(PAYMENT_LABEL) as PaymentMethod[]).filter((m) => !enabledMethods || enabledMethods[m])
  const { subtotal, discount, total } = billTotals(lines, discountPercent)
  return (
    <section className="flex flex-col gap-4 rounded-xl border border-border bg-card p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="section-label">Bill</h2>
          {customer ? (
            <>
              <p className="mt-1 flex items-center gap-2 text-[17px] font-bold">
                <span className="truncate">{customer.name}</span>
                {customer.member_level !== "none" ? (
                  <TagPill tone="accent" className="px-2 py-0.5 text-[11px]">
                    {MEMBER_LABEL[customer.member_level]}
                  </TagPill>
                ) : null}
              </p>
              <p className="text-[13px] text-muted-foreground">
                {customer.petName ? `${customer.petName} · ` : ""}
                {formatPhone(customer.phone_e164)}
              </p>
            </>
          ) : (
            <p className="mt-1 text-[14px] text-muted-foreground">No customer chosen.</p>
          )}
        </div>
        {onChangeCustomer ? (
          <Button variant="ghost" className="text-primary" onClick={onChangeCustomer}>
            {customer ? "Change" : "Choose customer"}
          </Button>
        ) : null}
      </div>

      {customer?.allergies ? (
        <p role="alert" className="flex items-start gap-2 rounded-lg bg-danger-soft px-3.5 py-2.5 text-[14px] font-semibold text-danger">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" /> Allergy: {customer.allergies}
        </p>
      ) : null}
      {customer?.behaviour ? (
        <p className="flex items-start gap-2 rounded-lg bg-warn-soft px-3.5 py-2.5 text-[14px] font-semibold text-warn">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" /> {customer.behaviour}
        </p>
      ) : null}

      {/* Lines */}
      {lines.length === 0 ? (
        <p className="rounded-lg bg-muted px-3.5 py-3 text-[14px] text-muted-foreground">Tap items to add them.</p>
      ) : (
        <ul className="flex flex-col">
          {lines.map((l, i) => (
            <li key={l.key} className="flex flex-col border-t border-line-soft py-2 first:border-t-0">
              <div className="flex items-start justify-between gap-3">
                <p className="min-w-0 text-[14px] leading-5 font-semibold">
                  <span className="mr-1.5 tabular-nums text-muted-foreground">{i + 1}.</span>
                  {l.description}
                </p>
                <span className="shrink-0 text-[14px] font-semibold tabular-nums">{formatMoney(lineAmount(l))}</span>
              </div>
              <div className="-ml-2 flex items-center">
                <Button variant="ghost" size="icon" aria-label={`One less ${l.description}`} disabled={l.qty <= 1} onClick={() => onQty(l.key, l.qty - 1)}>
                  <Minus className="size-4" />
                </Button>
                <span className="w-6 text-center text-[15px] font-semibold tabular-nums" aria-label="Quantity">
                  {l.qty}
                </span>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`One more ${l.description}`}
                  disabled={maxQty?.(l) !== undefined && l.qty >= (maxQty(l) ?? Infinity)}
                  onClick={() => onQty(l.key, l.qty + 1)}
                >
                  <Plus className="size-4" />
                </Button>
                <span className="ml-1 flex-1 text-[12px] text-muted-foreground">× {formatMoney(l.unit_price)}</span>
                <Button variant="ghost" size="icon" aria-label={`Remove ${l.description}`} onClick={() => onRemove(l.key)} className="-mr-2 text-muted-foreground">
                  <X className="size-4" />
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {/* Totals */}
      <dl className="flex flex-col gap-1.5 border-t border-dashed border-border pt-3 text-[14px]">
        <div className="flex justify-between">
          <dt className="text-muted-foreground">Subtotal</dt>
          <dd className="tabular-nums">{formatMoney(subtotal)}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-muted-foreground">
            Member discount{customer && discountPercent ? ` (${MEMBER_LABEL[customer.member_level]} ${discountPercent}%)` : ""}
          </dt>
          <dd className="tabular-nums">{discount ? `– ${formatMoney(discount)}` : formatMoney(0)}</dd>
        </div>
        <div className="flex items-baseline justify-between pt-1">
          <dt className="text-[16px] font-bold">Total</dt>
          <dd className="text-[24px] font-bold tabular-nums">{formatMoney(total)}</dd>
        </div>
      </dl>

      {/* Payment method: 2x2 on iPad, one row on phone */}
      <div role="radiogroup" aria-label="Payment method" className={cn("grid gap-2 md:grid-cols-2", methods.length >= 4 ? "grid-cols-4" : methods.length === 3 ? "grid-cols-3" : "grid-cols-2")}>
        {methods.map((m) => {
          const Icon = METHOD_ICON[m]
          return (
            <button
              key={m}
              type="button"
              role="radio"
              aria-checked={method === m}
              onClick={() => onMethod(m)}
              className={cn(
                "flex min-h-[56px] flex-col items-center justify-center gap-1 rounded-lg border-2 px-1 text-[12px] font-semibold md:flex-row md:gap-2 md:text-[14px]",
                method === m ? "border-primary bg-accent text-accent-foreground" : "border-border bg-card"
              )}
            >
              <Icon className="size-5" strokeWidth={1.75} />
              {PAYMENT_LABEL[m]}
            </button>
          )
        })}
      </div>

      <label className="flex min-h-11 items-center gap-3 text-[14px] font-semibold">
        <input
          type="checkbox"
          checked={sendReceipt}
          onChange={(e) => onSendReceipt(e.target.checked)}
          className="size-5 accent-[#0A66D9]"
        />
        Send receipt on WhatsApp
      </label>

      <FormError message={error} />

      <Button size="lg" className="w-full" disabled={busy || !customer || lines.length === 0 || !method} onClick={onCharge}>
        <span className="md:hidden">{sendReceipt ? "Charge & send receipt" : `Charge ${formatMoney(total)}`}</span>
        <span className="hidden md:inline">Charge {formatMoney(total)}</span>
      </Button>
      {!method && lines.length > 0 && customer ? (
        <p className="-mt-2 text-center text-[12px] text-muted-foreground">Choose how the customer pays.</p>
      ) : null}
    </section>
  )
}
