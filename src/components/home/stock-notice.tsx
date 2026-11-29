"use client"

import { AlertTriangle, ChevronRight } from "lucide-react"
import Link from "next/link"
import { useEffect, useState } from "react"

import { EXPIRY_WARNING_DAYS, listStock, stockWarnings } from "@/lib/stock"

/** Home (owner): one line when products are expired, expiring soon, or low. Nothing when all is fine. */
export function StockNotice({ today }: { today: string }) {
  const [w, setW] = useState<{ low: number; expiringSoon: number; expired: number } | null>(null)
  useEffect(() => {
    let cancelled = false
    listStock(today)
      .then((s) => !cancelled && setW(stockWarnings(s)))
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [today])

  if (!w || (!w.low && !w.expiringSoon && !w.expired)) return null
  const parts = [
    w.expired ? `${w.expired} with expired stock` : null,
    w.expiringSoon ? `${w.expiringSoon} expiring within ${EXPIRY_WARNING_DAYS} days` : null,
    w.low ? `${w.low} low or out of stock` : null,
  ].filter(Boolean)
  return (
    <Link
      href="/settings?section=stock"
      className={`flex min-h-[52px] items-center gap-3 rounded-xl px-4 py-2.5 ${w.expired ? "bg-danger-soft text-danger" : "bg-warn-soft text-warn"}`}
    >
      <AlertTriangle className="size-5 shrink-0" />
      <span className="flex-1 text-[14px] font-semibold">Stock: {parts.join(" · ")}</span>
      <ChevronRight className="size-5 shrink-0" />
    </Link>
  )
}
