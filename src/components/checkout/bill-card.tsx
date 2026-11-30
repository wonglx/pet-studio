"use client"

import { AlertTriangle, Banknote, CreditCard, Minus, Plus, QrCode, Tag, Wallet, X } from "lucide-react"
import { useState } from "react"

import { FormError } from "@/components/common/field"
import { TagPill } from "@/components/common/tag-pill"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { MEMBER_LABEL, type MemberLevel } from "@/lib/customers"
import {
  PAYMENT_LABEL,
  billTotals,
  extraDiscountLabel,
  lineAmount,
  type BillLine,
  type ExtraDiscount,
  type PaymentMethod,
} from "@/lib/checkout"
import { formatMoney } from "@/lib/format"
import { phoneText } from "@/lib/phone"
import { cn } from "@/lib/utils"

const METHOD_ICON = { cash: Banknote, card: CreditCard, duitnow_qr: QrCode, tng: Wallet } as const

/** BillCustomer.id for a walk-in */
export const WALK_IN_ID = "walk-in"

export type BillCustomer = {
  /** "walk-in" for a walk-in (no saved customer chosen) */
  id: string
  name: string
  phone_e164: string | null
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
  extra,
  onExtra,
  method,
  onMethod,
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
  /** Discount given at the counter */
  extra: ExtraDiscount | null
  onExtra: (d: ExtraDiscount | null) => void
  method: PaymentMethod | null
  onMethod: (m: PaymentMethod) => void
  onCharge: () => void
  busy: boolean
  error: string | null
  /** Payment methods switched on in Settings (all if not given) */
  enabledMethods?: Record<PaymentMethod, boolean>
  /** Highest quantity allowed for a line (products: what's in stock) */
  maxQty?: (line: BillLine) => number | undefined
}) {
  const methods = (Object.keys(PAYMENT_LABEL) as PaymentMethod[]).filter((m) => !enabledMethods || enabledMethods[m])
  const { subtotal, discount, extra: extraOff, total } = billTotals(lines, discountPercent, extra)
  const [picking, setPicking] = useState(false)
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
                {[customer.petName, customer.id === WALK_IN_ID ? "Walk-in" : null, phoneText(customer.phone_e164)].filter(Boolean).join(" · ")}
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
        {extra ? (
          <div className="flex items-center justify-between">
            <dt className="flex items-center gap-1 text-muted-foreground">
              Discount ({extraDiscountLabel(extra)})
              <button
                type="button"
                aria-label="Remove discount"
                onClick={() => onExtra(null)}
                className="-my-2 flex size-8 items-center justify-center rounded-full text-muted-foreground"
              >
                <X className="size-3.5" />
              </button>
            </dt>
            <dd className="tabular-nums">– {formatMoney(extraOff)}</dd>
          </div>
        ) : !picking ? (
          <div className="flex items-center justify-between">
            <dt className="text-muted-foreground">Discount</dt>
            <dd>
              <button
                type="button"
                disabled={lines.length === 0}
                onClick={() => setPicking(true)}
                className="-my-2 -mr-2 flex h-9 items-center gap-1.5 rounded-lg px-2 text-[14px] font-semibold text-primary disabled:opacity-40"
              >
                <Tag className="size-3.5" /> Add discount
              </button>
            </dd>
          </div>
        ) : null}
        {picking && !extra ? (
          <DiscountPicker
            onPick={(d) => {
              onExtra(d)
              setPicking(false)
            }}
            onCancel={() => setPicking(false)}
            maxAmount={subtotal - discount}
          />
        ) : null}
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
                "flex min-h-[56px] flex-col items-center justify-center gap-1 rounded-lg border px-1 text-[12px] font-semibold md:flex-row md:gap-2 md:text-[14px]",
                method === m ? "border-primary bg-accent text-accent-foreground" : "border-border bg-card"
              )}
            >
              <Icon className="size-5" strokeWidth={1.75} />
              {PAYMENT_LABEL[m]}
            </button>
          )
        })}
      </div>


      <FormError message={error} />

      <Button size="lg" className="w-full" disabled={busy || !customer || lines.length === 0 || !method} onClick={onCharge}>
        Charge {formatMoney(total)}
      </Button>
      {!method && lines.length > 0 && customer ? (
        <p className="-mt-2 text-center text-[12px] text-muted-foreground">Choose how the customer pays.</p>
      ) : null}
    </section>
  )
}

/** Quick % chips, or type a % / ringgit amount. */
function DiscountPicker({
  onPick,
  onCancel,
  maxAmount,
}: {
  onPick: (d: ExtraDiscount) => void
  onCancel: () => void
  maxAmount: number
}) {
  const [kind, setKind] = useState<ExtraDiscount["kind"]>("percent")
  const [value, setValue] = useState("")
  const [error, setError] = useState<string | null>(null)

  function apply() {
    const n = Number(value)
    if (!value.trim() || !Number.isFinite(n) || n <= 0) return setError("Type how much discount to give.")
    if (kind === "percent" && n > 100) return setError("A discount can't be more than 100%.")
    if (kind === "amount" && n > maxAmount) return setError(`A discount can't be more than the bill (${formatMoney(maxAmount)}).`)
    onPick({ kind, value: kind === "percent" ? Math.round(n * 100) / 100 : Math.round(n * 100) / 100 })
  }

  return (
    <div className="flex flex-col gap-2.5 rounded-lg bg-muted p-3">
      <div className="flex items-center justify-between">
        <p className="text-[13px] font-semibold">Give a discount</p>
        <button type="button" onClick={onCancel} aria-label="Close" className="-m-2 flex size-9 items-center justify-center rounded-full text-muted-foreground">
          <X className="size-4" />
        </button>
      </div>
      <div className="grid grid-cols-4 gap-2">
        {[5, 10, 15, 20].map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => onPick({ kind: "percent", value: p })}
            className="h-11 rounded-full border border-border bg-card text-[15px] font-semibold"
          >
            {p}%
          </button>
        ))}
      </div>
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          apply()
        }}
      >
        <div role="radiogroup" aria-label="Discount type" className="flex shrink-0 rounded-lg border border-border bg-card p-0.5">
          {(["percent", "amount"] as const).map((k) => (
            <button
              key={k}
              type="button"
              role="radio"
              aria-checked={kind === k}
              onClick={() => setKind(k)}
              className={cn("keep-bg h-10 w-11 rounded-md text-[14px] font-semibold", kind === k ? "bg-primary text-primary-foreground" : "text-muted-foreground")}
            >
              {k === "percent" ? "%" : "RM"}
            </button>
          ))}
        </div>
        <Input
          inputMode="decimal"
          aria-label={kind === "percent" ? "Discount in %" : "Discount in RM"}
          placeholder={kind === "percent" ? "e.g. 12" : "e.g. 5.00"}
          value={value}
          onChange={(e) => {
            setValue(e.target.value.replace(/[^0-9.]/g, ""))
            setError(null)
          }}
        />
        <Button type="submit" className="shrink-0">
          Apply
        </Button>
      </form>
      <FormError message={error} />
    </div>
  )
}
