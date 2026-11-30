"use client"

import { AlertTriangle, ChevronRight, PackagePlus } from "lucide-react"
import { useEffect, useState } from "react"

import { Field, FormError } from "@/components/common/field"
import { TagPill } from "@/components/common/tag-pill"
import { NumberInput, SettingsCard, useSave } from "@/components/settings/settings-ui"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { formatDay, formatLongDate } from "@/lib/format"
import {
  EXPIRY_WARNING_DAYS,
  MOVE_LABEL,
  adjustStock,
  listMoves,
  listStock,
  receiveStock,
  setMinStock,
  stockWarnings,
  type Batch,
  type ProductStock,
  type StockMove,
} from "@/lib/stock"
import { daysBetween, klDate } from "@/lib/time"
import { cn } from "@/lib/utils"

const expiryText = (date: string, today: string) => {
  const d = daysBetween(today, date)
  if (d < 0) return `expired ${formatLongDate(date + "T12:00:00+08:00")}`
  if (d === 0) return "expires today"
  return `expires ${formatLongDate(date + "T12:00:00+08:00")} (${d} day${d === 1 ? "" : "s"})`
}

/** Settings > Stock: products the shop sells, with counts, expiry dates and warnings. */
export function StockSection() {
  const today = klDate()
  const [stock, setStock] = useState<ProductStock[] | null>(null)
  const [openId, setOpenId] = useState<string | null>(null)
  const [version, setVersion] = useState(0)
  const reload = () => setVersion((v) => v + 1)

  useEffect(() => {
    let cancelled = false
    listStock(today).then((s) => !cancelled && setStock(s))
    return () => {
      cancelled = true
    }
  }, [today, version])

  if (!stock) return <p className="text-[14px] text-muted-foreground">Loading…</p>
  const w = stockWarnings(stock)
  const open = stock.find((s) => s.product.id === openId) ?? null

  return (
    <div className="flex flex-col gap-5">
      {w.low || w.expiringSoon || w.expired ? (
        <div className="flex flex-wrap gap-2">
          {w.expired ? <TagPill tone="danger">{w.expired} with expired stock</TagPill> : null}
          {w.expiringSoon ? <TagPill tone="warn">{w.expiringSoon} expiring within {EXPIRY_WARNING_DAYS} days</TagPill> : null}
          {w.low ? <TagPill tone="warn">{w.low} low or out of stock</TagPill> : null}
        </div>
      ) : null}

      <SettingsCard footer="Only products you sell. Add products and prices under Services & Prices. Checkout sells the stock that expires first; expired stock can't be sold.">
        {stock.length === 0 ? (
          <p className="p-4 text-[14px] text-muted-foreground">No products yet. Add them in Services & Prices › Products.</p>
        ) : (
          stock.map((s) => (
            <button
              key={s.product.id}
              type="button"
              onClick={() => setOpenId(s.product.id)}
              className={cn("flex min-h-[64px] w-full items-center gap-3 border-t border-line-soft px-4 py-2 text-left first:border-t-0", !s.product.active && "opacity-60")}
            >
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px] font-semibold">
                  {s.product.name}
                  {!s.product.active ? " (off)" : ""}
                </span>
                <span className="block text-[13px] text-muted-foreground">
                  {s.available} in stock{s.product.min_stock ? ` · minimum ${s.product.min_stock}` : ""}
                  {s.earliestExpiry ? ` · next ${expiryText(s.earliestExpiry, today)}` : ""}
                </span>
              </span>
              <span className="flex shrink-0 flex-wrap justify-end gap-1">
                {s.expiredQty ? <TagPill tone="danger">{s.expiredQty} expired</TagPill> : null}
                {s.expiringSoonQty ? <TagPill tone="warn">{s.expiringSoonQty} expiring soon</TagPill> : null}
                {s.status === "out" ? <TagPill tone="danger">Out of stock</TagPill> : s.status === "low" ? <TagPill tone="warn">Low</TagPill> : null}
              </span>
              <ChevronRight className="size-4 shrink-0 text-line-strong" />
            </button>
          ))
        )}
      </SettingsCard>

      <Dialog open={Boolean(open)} onOpenChange={(o) => !o && setOpenId(null)}>
        <DialogContent className="sm:max-w-xl">{open ? <ProductStockForm key={open.product.id} stock={open} today={today} onChanged={reload} /> : null}</DialogContent>
      </Dialog>
    </div>
  )
}

function ProductStockForm({ stock, today, onChanged }: { stock: ProductStock; today: string; onChanged: () => void }) {
  const [qty, setQty] = useState("")
  const [expiry, setExpiry] = useState("")
  const [note, setNote] = useState("")
  const [minStock, setMin] = useState(String(stock.product.min_stock))
  const [moves, setMoves] = useState<StockMove[] | null>(null)
  const [adjusting, setAdjusting] = useState<Batch | null>(null)
  const receive = useSave()
  const min = useSave()

  useEffect(() => {
    listMoves(stock.product.id).then(setMoves).catch(() => setMoves([]))
  }, [stock])

  return (
    <div className="flex flex-col gap-5">
      <DialogHeader>
        <DialogTitle>{stock.product.name}</DialogTitle>
        <DialogDescription>
          {stock.available} in stock
          {stock.expiredQty ? ` · ${stock.expiredQty} expired` : ""}
        </DialogDescription>
      </DialogHeader>

      {/* Receive a delivery */}
      <section className="flex flex-col gap-3 rounded-xl border border-border p-4">
        <h3 className="flex items-center gap-2 text-[15px] font-bold">
          <PackagePlus className="size-5" strokeWidth={1.75} /> Stock in (new delivery)
        </h3>
        <div className="grid grid-cols-2 gap-3">
          <Field label="How many" htmlFor="stock-qty">
            <Input id="stock-qty" type="number" inputMode="numeric" min="1" step="1" value={qty} onChange={(e) => setQty(e.target.value)} />
          </Field>
          <Field label="Expiry date" htmlFor="stock-expiry" hint="Leave empty if it doesn't expire">
            <Input id="stock-expiry" type="date" min={today} value={expiry} onChange={(e) => setExpiry(e.target.value)} />
          </Field>
        </div>
        <Field label="Note" htmlFor="stock-note">
          <Input id="stock-note" placeholder="e.g. supplier, invoice no." value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>
        <FormError message={receive.error} />
        <Button
          disabled={!/^\d+$/.test(qty) || Number(qty) < 1 || receive.state === "saving"}
          onClick={() =>
            receive
              .run(() => receiveStock(stock.product.id, Number(qty), expiry || null, note))
              .then((ok) => {
                if (!ok) return
                setQty("")
                setExpiry("")
                setNote("")
                onChanged()
              })
          }
        >
          {receive.state === "saving" ? "Saving…" : `Add ${/^\d+$/.test(qty) && Number(qty) > 0 ? qty + " " : ""}to stock`}
        </Button>
        {receive.state === "saved" ? <p role="status" className="text-[13px] font-semibold text-success-ink">Added to stock.</p> : null}
      </section>

      {/* Batches on the shelf */}
      <section className="flex flex-col gap-2">
        <h3 className="section-label">Batches</h3>
        {stock.batches.filter((b) => b.qty_left > 0).length === 0 ? (
          <p className="text-[14px] text-muted-foreground">Nothing on the shelf.</p>
        ) : (
          <ul className="overflow-hidden rounded-xl border border-border">
            {stock.batches
              .filter((b) => b.qty_left > 0)
              .map((b) => {
                const expired = Boolean(b.expiry_date && b.expiry_date < today)
                const soon = Boolean(b.expiry_date && !expired && daysBetween(today, b.expiry_date) <= EXPIRY_WARNING_DAYS)
                return (
                  <li key={b.id} className="flex items-center gap-3 border-t border-line-soft px-4 py-2.5 first:border-t-0">
                    <div className="min-w-0 flex-1">
                      <p className="text-[15px] font-semibold">
                        {b.qty_left} <span className="font-normal text-muted-foreground">of {b.qty_received}</span>
                      </p>
                      <p className={cn("text-[13px]", expired ? "font-semibold text-danger" : soon ? "font-semibold text-warn" : "text-muted-foreground")}>
                        {b.expiry_date ? expiryText(b.expiry_date, today) : "no expiry date"} · received {formatDay(b.received_at)}
                      </p>
                    </div>
                    {expired ? <AlertTriangle className="size-4 shrink-0 text-danger" /> : null}
                    <Button variant={expired ? "destructive" : "secondary"} onClick={() => setAdjusting(b)}>
                      {expired ? "Write off" : "Adjust"}
                    </Button>
                  </li>
                )
              })}
          </ul>
        )}
        {adjusting ? (
          <AdjustBatch
            batch={adjusting}
            expired={Boolean(adjusting.expiry_date && adjusting.expiry_date < today)}
            onDone={() => {
              setAdjusting(null)
              onChanged()
            }}
            onCancel={() => setAdjusting(null)}
          />
        ) : null}
      </section>

      {/* Low-stock warning level */}
      <section className="flex items-center justify-between gap-3 rounded-xl border border-border px-4 py-3">
        <div>
          <p className="text-[15px] font-semibold">Warn me below</p>
          <p className="text-[12px] text-muted-foreground">0 = no low-stock warning</p>
        </div>
        <div className="flex items-center gap-2">
          <NumberInput label="Minimum stock" step="1" value={minStock} onChange={setMin} />
          <Button
            variant="secondary"
            disabled={!/^\d+$/.test(minStock) || min.state === "saving"}
            onClick={() => min.run(() => setMinStock(stock.product.id, Number(minStock))).then((ok) => ok && onChanged())}
          >
            {min.state === "saved" ? "Saved" : "Save"}
          </Button>
        </div>
      </section>
      <FormError message={min.error} />

      {/* History */}
      <section className="flex flex-col gap-2">
        <h3 className="section-label">History</h3>
        {moves === null ? (
          <p className="text-[14px] text-muted-foreground">Loading…</p>
        ) : moves.length === 0 ? (
          <p className="text-[14px] text-muted-foreground">No changes yet.</p>
        ) : (
          <ul className="overflow-hidden rounded-xl border border-border">
            {moves.map((m) => (
              <li key={m.id} className="flex items-center justify-between gap-3 border-t border-line-soft px-4 py-2 text-[14px] first:border-t-0">
                <span className="min-w-0">
                  <span className="block font-semibold">{MOVE_LABEL[m.reason]}</span>
                  <span className="block truncate text-[12px] text-muted-foreground">
                    {formatDay(m.created_at)}
                    {m.staff ? ` · ${m.staff.name}` : ""}
                    {m.note ? ` · ${m.note}` : ""}
                  </span>
                </span>
                <span className={cn("shrink-0 font-semibold tabular-nums", m.change > 0 ? "text-success-ink" : "text-foreground")}>
                  {m.change > 0 ? `+${m.change}` : m.change}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}

/** Write off expired / damaged stock, or correct a count, for one batch. */
function AdjustBatch({ batch, expired, onDone, onCancel }: { batch: Batch; expired: boolean; onDone: () => void; onCancel: () => void }) {
  const [reason, setReason] = useState<"expired" | "damaged" | "adjusted">(expired ? "expired" : "damaged")
  const [left, setLeft] = useState(expired ? "0" : String(batch.qty_left))
  const [note, setNote] = useState("")
  const save = useSave()
  const reasons = [
    { value: "expired", label: "Expired" },
    { value: "damaged", label: "Damaged" },
    { value: "adjusted", label: "Count fix" },
  ] as const
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-primary p-4">
      <p className="text-[15px] font-bold">
        {expired ? "Write off this batch" : "Adjust this batch"} ({batch.qty_left} left)
      </p>
      <div role="radiogroup" aria-label="Reason" className="flex flex-wrap gap-2">
        {reasons.map((r) => (
          <button
            key={r.value}
            type="button"
            role="radio"
            aria-checked={reason === r.value}
            onClick={() => setReason(r.value)}
            className={cn("h-11 rounded-full border px-4 text-[14px] font-semibold", reason === r.value ? "border-transparent bg-accent text-accent-foreground" : "border-border bg-card")}
          >
            {r.label}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Count after" htmlFor="adjust-left" hint={`0 to ${batch.qty_received}`}>
          <Input id="adjust-left" type="number" inputMode="numeric" min="0" step="1" value={left} onChange={(e) => setLeft(e.target.value)} />
        </Field>
        <Field label="Note" htmlFor="adjust-note">
          <Input id="adjust-note" value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>
      </div>
      <FormError message={save.error} />
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
        <Button
          disabled={!/^\d+$/.test(left) || save.state === "saving"}
          onClick={() => save.run(() => adjustStock(batch.id, Number(left), reason, note)).then((ok) => ok && onDone())}
        >
          Save
        </Button>
      </div>
    </div>
  )
}
