"use client"

import { useSyncExternalStore } from "react"
import { createPortal } from "react-dom"

import type { ReceiptData, ReceiptShop } from "@/lib/receipt"
import type { ReceiptPaper } from "@/lib/settings"

/**
 * A plain black-and-white copy of the receipt that only shows up on paper.
 * Its width follows Settings › Receipts › Paper size (58mm roll, 80mm roll or A4);
 * see `globals.css`, which also hides everything else while printing.
 */
export function ReceiptPrintCopy({ data, shop, footer, paper = "80" }: { data: ReceiptData; shop: ReceiptShop; footer?: string; paper?: ReceiptPaper }) {
  // Only in the browser (the copy is put straight into <body>).
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  )
  if (!mounted) return null

  const row = "flex justify-between gap-3"
  return createPortal(
    <div id="print-receipt" aria-hidden>
      {/* Page margins: small on a receipt roll, normal on A4 */}
      <style>{`@media print { @page { ${paper === "a4" ? "size: A4; margin: 15mm;" : "margin: 2mm;"} } }`}</style>
      <div className="print-receipt-paper" data-paper={paper}>
        <div className="flex flex-col items-center text-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.svg" alt="" width={56} height={56} className="mb-1.5 rounded-full" />
          <p className="print-big font-bold">{shop.name}</p>
          {shop.registration ? <p>{shop.registration}</p> : null}
          {shop.address ? <p className="whitespace-pre-line">{shop.address}</p> : null}
          {shop.phone ? <p>Tel / WhatsApp {shop.phone}</p> : null}
        </div>
        <hr />
        <div className="flex flex-col gap-0.5">
          <div className={row}>
            <span>Receipt no.</span>
            <span className="font-bold">{data.number}</span>
          </div>
          <div className={row}>
            <span>Date</span>
            <span>{data.when}</span>
          </div>
          <div className={row}>
            <span>Customer</span>
            <span className="text-right">{data.customer}</span>
          </div>
          {data.pet ? (
            <div className={row}>
              <span>Pet</span>
              <span className="text-right">{data.pet}</span>
            </div>
          ) : null}
          {data.servedBy ? (
            <div className={row}>
              <span>Served by</span>
              <span className="text-right">{data.servedBy}</span>
            </div>
          ) : null}
        </div>
        <hr />
        <ul className="flex flex-col gap-1">
          {data.lines.map((l) => (
            <li key={l.no} className={row}>
              <span>
                {l.no}. {l.text}
              </span>
              <span className="shrink-0">{l.amount}</span>
            </li>
          ))}
        </ul>
        <hr />
        <div className="flex flex-col gap-0.5">
          {data.sums.map((s) => (
            <div key={s.label} className={row}>
              <span>{s.label}</span>
              <span>{s.amount}</span>
            </div>
          ))}
          <div className={`${row} pt-1 print-big font-bold`}>
            <span>Total</span>
            <span>{data.total}</span>
          </div>
          <div className={row}>
            <span>Paid by</span>
            <span>{data.paidBy}</span>
          </div>
        </div>
        {data.refunds.length ? (
          <>
            <hr />
            <p className="font-bold">{data.refundBadge ?? "Refunds"}</p>
            {data.refunds.map((r) => (
              <div key={r.text} className={row}>
                <span>{r.text}</span>
                <span className="shrink-0">{r.amount}</span>
              </div>
            ))}
            <div className={`${row} font-bold`}>
              <span>After refunds</span>
              <span>{data.afterRefunds}</span>
            </div>
          </>
        ) : null}
        <hr />
        <p className="text-center">{footer || "Thank you for visiting!"}</p>
      </div>
    </div>,
    document.body
  )
}
