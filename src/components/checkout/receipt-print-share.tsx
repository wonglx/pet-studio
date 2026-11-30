"use client"

import { Printer, Share } from "lucide-react"
import { useEffect, useMemo, useState } from "react"

import { ReceiptPrintCopy } from "@/components/checkout/receipt-print"
import { Button } from "@/components/ui/button"
import type { Invoice } from "@/lib/checkout"
import { formatPhone } from "@/lib/phone"
import { receiptData, type ReceiptShop } from "@/lib/receipt"
import { receiptImage } from "@/lib/receipt-image"
import { getSetting, type ReceiptPaper, type ShopDetails } from "@/lib/settings"

/** iPhone or iPad (iPadOS says "Macintosh" but has a touch screen). */
function isIOS() {
  return /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)
}

const DEFAULT_SHOP: ReceiptShop = { name: "Joey's Pet Studio", phone: "", address: "" }

/**
 * Print and Share buttons for a receipt.
 * - Print: the iPad's print sheet (AirPrint), with a receipt-sized black-and-white copy.
 * - Share: the share sheet with the receipt as a picture, so it can go to WhatsApp
 *   (also for walk-ins without a saved phone), AirDrop, Messages or Save Image.
 */
export function ReceiptPrintShare({ invoice, footer, paper = "80" }: { invoice: Invoice; footer?: string; paper?: ReceiptPaper }) {
  const [shop, setShop] = useState<ReceiptShop>(DEFAULT_SHOP)
  // The picture, tagged with what it was made from, so an old one is never shared.
  const [made, setMade] = useState<{ from: unknown; file: File } | null>(null)
  const [error, setError] = useState("")
  const [hint, setHint] = useState("")
  const data = useMemo(() => receiptData(invoice), [invoice])

  useEffect(() => {
    let cancelled = false
    getSetting<Partial<ShopDetails>>("shop", {})
      .then((s) => {
        if (cancelled) return
        setShop({
          name: s.name || DEFAULT_SHOP.name,
          phone: s.phone_e164 ? formatPhone(s.phone_e164) : "",
          address: s.address ?? "",
        })
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [])

  // Make the picture ahead of time: the iPad only opens the share sheet straight after a tap.
  useEffect(() => {
    let cancelled = false
    const from = [data, shop, footer]
    receiptImage(data, shop, footer)
      .then((blob) => !cancelled && setMade({ from, file: new File([blob], `Receipt ${data.number}.png`, { type: "image/png" }) }))
      .catch(() => !cancelled && setError("Could not make the receipt picture."))
    return () => {
      cancelled = true
    }
  }, [data, shop, footer])
  const from = made?.from as unknown[] | undefined
  const file = from && from[0] === data && from[1] === shop && from[2] === footer ? made!.file : null

  function print() {
    // On iPhone / iPad (above all the Home Screen app) Safari can ignore window.print().
    // The share sheet always has a "Print" button, so open it with the receipt picture.
    if (isIOS() && file && navigator.canShare?.({ files: [file] })) {
      setHint("Tap Print in the menu that opens.")
      void share()
      return
    }
    window.print()
  }

  async function share() {
    if (!file) {
      setHint("The receipt picture is still being made. Try again in a moment.")
      return
    }
    setError("")
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: `Receipt ${data.number}` })
      } catch (e) {
        // Closing the share sheet is not an error.
        if ((e as Error).name !== "AbortError") setError("Could not open sharing. Try again.")
      }
      return
    }
    // Computers without a share sheet: save the picture instead.
    const url = URL.createObjectURL(file)
    const a = document.createElement("a")
    a.href = url
    a.download = file.name
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  return (
    <>
      <ReceiptPrintCopy data={data} shop={shop} footer={footer} paper={paper} />
      <Button variant="secondary" className="w-full sm:flex-1" onClick={print}>
        <Printer className="size-[18px]" strokeWidth={1.75} />
        Print
      </Button>
      <Button variant="secondary" className="w-full sm:flex-1" onClick={share}>
        <Share className="size-[18px]" strokeWidth={1.75} />
        Share
      </Button>
      {hint && !error ? <p className="w-full text-center text-[13px] text-muted-foreground sm:basis-full">{hint}</p> : null}
      {error ? <p className="w-full text-center text-[13px] text-danger sm:basis-full">{error}</p> : null}
    </>
  )
}
