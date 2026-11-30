"use client"

import { ChevronRight, Search } from "lucide-react"
import { useEffect, useState } from "react"

import { FormError } from "@/components/common/field"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { PAYMENT_LABEL, invoiceCustomerName, listRecentInvoices, type InvoiceSummary } from "@/lib/checkout"
import { formatDay, formatMoney, formatTime } from "@/lib/format"
import { formatPhone } from "@/lib/phone"
import { refundStatus } from "@/lib/refunds"

/** Past receipts: find an invoice by number, name or phone, to see it again or refund it. */
export function PastReceiptsDialog({
  open,
  onOpenChange,
  onOpen,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onOpen: (invoiceId: string) => void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex h-[min(680px,90dvh)] flex-col">
        <DialogHeader>
          <DialogTitle>Past receipts</DialogTitle>
          <DialogDescription>Search by receipt number, name or phone. Open one to send it again or make a refund.</DialogDescription>
        </DialogHeader>
        {open ? <ReceiptList onOpen={onOpen} /> : null}
      </DialogContent>
    </Dialog>
  )
}

function ReceiptList({ onOpen }: { onOpen: (invoiceId: string) => void }) {
  const [search, setSearch] = useState("")
  const [rows, setRows] = useState<InvoiceSummary[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    const t = setTimeout(() => {
      listRecentInvoices(search)
        .then((r) => {
          if (cancelled) return
          setRows(r)
          setError(null)
        })
        .catch(() => !cancelled && setError("Could not load receipts. Check the internet connection and try again."))
    }, 250)
    return () => {
      cancelled = true
      clearTimeout(t)
    }
  }, [search])

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input aria-label="Search receipts" placeholder="INV-000123, name or phone" className="pl-9" value={search} onChange={(e) => setSearch(e.target.value)} />
      </div>
      <FormError message={error} />
      <ul className="-mx-2 flex min-h-0 flex-1 flex-col overflow-y-auto">
        {rows === null ? (
          <li className="px-2 text-[14px] text-muted-foreground">Loading…</li>
        ) : rows.length === 0 ? (
          <li className="px-2 text-[14px] text-muted-foreground">No receipts found.</li>
        ) : (
          rows.map((r) => {
            const refunded = r.credit_notes.reduce((s, c) => s + Number(c.amount), 0)
            const status = refundStatus(r.total, refunded)
            return (
              <li key={r.id}>
                <button
                  type="button"
                  onClick={() => onOpen(r.id)}
                  className="flex min-h-14 w-full items-center gap-3 rounded-lg border-t border-line-soft px-2 py-2 text-left first:border-t-0 hover:bg-muted"
                >
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-2 text-[14px] font-semibold">
                      <span className="tabular-nums">{r.invoice_no}</span>
                      <span className="truncate">{invoiceCustomerName(r)}</span>
                      {status !== "none" ? (
                        <span className="shrink-0 rounded-full bg-warn-soft px-2 py-0.5 text-[11px] font-semibold text-warn">
                          {status === "full" ? "Refunded" : "Partly refunded"}
                        </span>
                      ) : null}
                    </p>
                    <p className="text-[12px] text-muted-foreground">
                      {formatDay(r.paid_at)}, {formatTime(r.paid_at)} · {PAYMENT_LABEL[r.payment_method]}{r.customer.phone_e164 ? ` · ${formatPhone(r.customer.phone_e164)}` : ""}
                    </p>
                  </div>
                  <span className="shrink-0 text-[14px] font-semibold tabular-nums">{formatMoney(r.total)}</span>
                  <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
                </button>
              </li>
            )
          })
        )}
      </ul>
    </div>
  )
}
