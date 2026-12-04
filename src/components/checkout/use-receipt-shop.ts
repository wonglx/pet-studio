"use client"

import { useEffect, useState } from "react"

import { formatPhone } from "@/lib/phone"
import type { ReceiptShop } from "@/lib/receipt"
import { getSetting, type ShopDetails } from "@/lib/settings"

export const DEFAULT_SHOP: ReceiptShop = { name: "Joey's Pet Studio", phone: "", address: "", registration: "" }

let cached: Promise<ReceiptShop> | null = null

/** Shop name, phone, address and registration no. for receipts (Settings › Shop details). */
export function loadReceiptShop(reload = false): Promise<ReceiptShop> {
  if (!cached || reload) {
    cached = getSetting<Partial<ShopDetails>>("shop", {}).then((s) => ({
      name: s.name || DEFAULT_SHOP.name,
      phone: s.phone_e164 ? formatPhone(s.phone_e164) : "",
      address: s.address ?? "",
      registration: s.registration?.trim() ?? "",
    }))
    cached.catch(() => (cached = null))
  }
  return cached
}

export function useReceiptShop(): ReceiptShop {
  const [shop, setShop] = useState<ReceiptShop>(DEFAULT_SHOP)
  useEffect(() => {
    let cancelled = false
    loadReceiptShop()
      .then((s) => !cancelled && setShop(s))
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [])
  return shop
}
