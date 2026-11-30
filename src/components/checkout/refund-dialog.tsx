"use client"

import { Minus, Plus } from "lucide-react"
import { useState } from "react"

import { FormError } from "@/components/common/field"
import { SegmentedControl } from "@/components/common/segmented-control"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { PAYMENT_LABEL, invoiceCustomerName, type Invoice, type PaymentMethod } from "@/lib/checkout"
import { formatMoney } from "@/lib/format"
import {
  REFUND_REASON_LABEL,
  recordRefund,
  refundAmountForItems,
  refundErrorMessage,
  refundLeft,
  refundedQty,
  type RefundReason,
} from "@/lib/refunds"
import { cn } from "@/lib/utils"

/** "Refund" — choose items (or an amount), reason and how the money goes back. Saves a credit note. */
export function RefundDialog({
  invoice,
  open,
  onOpenChange,
  onRefunded,
}: {
  invoice: Invoice
  open: boolean
  onOpenChange: (open: boolean) => void
  /** The new credit note's id */
  onRefunded: (creditNoteId: string) => void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto">
        {open ? <RefundForm key={invoice.id} invoice={invoice} onRefunded={onRefunded} onClose={() => onOpenChange(false)} /> : null}
      </DialogContent>
    </Dialog>
  )
}

function RefundForm({ invoice, onRefunded, onClose }: { invoice: Invoice; onRefunded: (id: string) => void; onClose: () => void }) {
  const left = refundLeft(invoice)
  const lines = invoice.invoice_lines.map((l) => ({ ...l, canRefund: Math.max(0, Number(l.qty) - refundedQty(invoice, l)) }))
  const [mode, setMode] = useState<"items" | "amount">("items")
  const [picks, setPicks] = useState<Map<string, number>>(new Map())
  const [amountText, setAmountText] = useState("")
  const [reason, setReason] = useState<RefundReason | null>(null)
  const [method, setMethod] = useState<PaymentMethod>(invoice.payment_method)
  const [note, setNote] = useState("")
  const [restock, setRestock] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const pickedProducts = lines.some((l) => (picks.get(l.id) ?? 0) > 0 && l.service?.kind === "product")
  const typedAmount = Math.round(Number(amountText.replace(/,/g, "")) * 100) / 100
  const amount = mode === "items" ? (picks.size ? refundAmountForItems(invoice, picks) : 0) : Number.isFinite(typedAmount) ? typedAmount : 0

  function setPick(id: string, qty: number) {
    setPicks((p) => {
      const next = new Map(p)
      if (qty > 0) next.set(id, qty)
      else next.delete(id)
      return next
    })
  }

  function everything() {
    setMode("items")
    setPicks(new Map(lines.filter((l) => l.canRefund > 0).map((l) => [l.id, l.canRefund])))
  }

  async function save() {
    if (amount <= 0) return setError(mode === "items" ? "Choose what to refund." : "Enter the amount to refund.")
    if (amount > left) return setError(`You can refund at most ${formatMoney(left)}.`)
    if (!reason) return setError("Choose a reason.")
    setBusy(true)
    setError(null)
    try {
      const id = await recordRefund({
        invoiceId: invoice.id,
        items: mode === "items" ? picks : new Map(),
        amount: mode === "amount" ? amount : null,
        method,
        reason,
        note,
        restock: pickedProducts && restock,
      })
      onRefunded(id)
    } catch (err) {
      setError(refundErrorMessage(err as { code?: string; message?: string }))
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <DialogHeader>
        <DialogTitle>Refund</DialogTitle>
        <DialogDescription className="text-[14px]">
          Invoice {invoice.invoice_no} · {invoiceCustomerName(invoice)} · paid {formatMoney(invoice.total)}
          {left < Number(invoice.total) ? ` · ${formatMoney(left)} left to refund` : ""}
        </DialogDescription>
      </DialogHeader>

      <SegmentedControl
        label="What to refund"
        value={mode}
        onChange={setMode}
        options={[
          { value: "items", label: "Choose items" },
          { value: "amount", label: "Amount only" },
        ]}
      />

      {mode === "items" ? (
        <div className="flex flex-col gap-1">
          <ul className="flex flex-col">
            {lines.map((l, i) => {
              const pick = picks.get(l.id) ?? 0
              const done = l.canRefund <= 0
              return (
                <li key={l.id} className="flex items-center gap-2 border-t border-line-soft py-1.5 first:border-t-0">
                  <div className={cn("min-w-0 flex-1 text-[14px]", done && "text-muted-foreground")}>
                    <p className="font-semibold">
                      <span className="mr-1.5 tabular-nums text-muted-foreground">{i + 1}.</span>
                      {l.description}
                    </p>
                    <p className="text-[12px] text-muted-foreground">
                      {done ? "Already refunded" : `${Number(l.qty)} × ${formatMoney(l.unit_price)}${l.canRefund < Number(l.qty) ? ` · ${l.canRefund} left` : ""}`}
                    </p>
                  </div>
                  {done ? null : (
                    <div className="flex items-center">
                      <Button variant="ghost" size="icon" aria-label={`One less ${l.description}`} disabled={pick <= 0} onClick={() => setPick(l.id, Math.max(0, Math.ceil(pick) - 1))}>
                        <Minus className="size-4" />
                      </Button>
                      <span className="w-7 text-center text-[15px] font-semibold tabular-nums" aria-label={`Refund how many ${l.description}`}>
                        {pick}
                      </span>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`One more ${l.description}`}
                        disabled={pick >= l.canRefund}
                        onClick={() => setPick(l.id, Math.min(l.canRefund, pick + 1))}
                      >
                        <Plus className="size-4" />
                      </Button>
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
          <Button variant="ghost" className="self-start text-primary" onClick={everything}>
            Refund everything
          </Button>
          {Number(invoice.discount) > 0 ? (
            <p className="text-[12px] text-muted-foreground">The member discount is taken off, so the customer gets back what they paid.</p>
          ) : null}
        </div>
      ) : (
        <div className="flex flex-col gap-1.5">
          <label htmlFor="refund-amount" className="text-[13px] font-semibold">
            Amount to refund (at most {formatMoney(left)})
          </label>
          <div className="flex items-center gap-2">
            <span className="text-[15px] font-semibold text-muted-foreground">RM</span>
            <Input id="refund-amount" inputMode="decimal" placeholder="0.00" value={amountText} onChange={(e) => setAmountText(e.target.value)} />
          </div>
        </div>
      )}

      <div className="flex flex-col gap-2">
        <p className="text-[13px] font-semibold">Reason</p>
        <div role="radiogroup" aria-label="Reason" className="flex flex-wrap gap-2">
          {(Object.keys(REFUND_REASON_LABEL) as RefundReason[]).map((r) => (
            <button
              key={r}
              type="button"
              role="radio"
              aria-checked={reason === r}
              onClick={() => setReason(r)}
              className={cn(
                "h-11 rounded-full border px-4 text-[14px] font-semibold transition-colors",
                reason === r ? "border-transparent bg-accent text-accent-foreground" : "border-border bg-card"
              )}
            >
              {REFUND_REASON_LABEL[r]}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <p className="text-[13px] font-semibold">Money goes back by</p>
        <div role="radiogroup" aria-label="Money goes back by" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {(Object.keys(PAYMENT_LABEL) as PaymentMethod[]).map((m) => (
            <button
              key={m}
              type="button"
              role="radio"
              aria-checked={method === m}
              onClick={() => setMethod(m)}
              className={cn(
                "min-h-11 rounded-lg border px-2 text-[13px] font-semibold",
                method === m ? "border-primary bg-accent text-accent-foreground" : "border-border bg-card"
              )}
            >
              {PAYMENT_LABEL[m]}
            </button>
          ))}
        </div>
      </div>

      <Textarea
        aria-label="Note (optional)"
        placeholder={mode === "amount" ? "What is it for? (shown on the credit note)" : "Note (optional)"}
        value={note}
        onChange={(e) => setNote(e.target.value)}
        className="min-h-14"
      />

      {pickedProducts ? (
        <label className="flex min-h-11 items-center justify-between gap-3">
          <span className="text-[14px] font-semibold">Put returned products back in stock</span>
          <Switch checked={restock} onCheckedChange={setRestock} />
        </label>
      ) : null}

      <p className="text-[13px] text-muted-foreground">
        The invoice stays as it is. A credit note with its own number is made for this refund. Give the money back to the customer
        yourself.
      </p>

      <FormError message={error} />

      <DialogFooter>
        <Button type="button" variant="secondary" onClick={onClose} disabled={busy}>
          Cancel
        </Button>
        <Button type="button" onClick={save} disabled={busy || amount <= 0} className="bg-destructive text-white hover:bg-destructive/90">
          {busy ? "Saving…" : `Refund ${formatMoney(amount)}`}
        </Button>
      </DialogFooter>
    </div>
  )
}
