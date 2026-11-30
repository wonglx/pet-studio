// Draws the receipt as a PNG picture, so staff can share it (WhatsApp, AirDrop,
// Save Image…) from the iPad's share sheet. Plain canvas: no extra library.

import type { ReceiptData, ReceiptShop } from "@/lib/receipt"

const W = 400 // picture width in CSS px (saved at 3× for a sharp image)
const PAD = 28
const SCALE = 3
const INK = "#1C1C1E"
const MUTED = "#6E6E73"
const LINE = "#D1D1D6"
const GREEN = "#1E7A3C"

/** Never waits more than `ms`: a slow phone must still get its picture. */
function withTimeout<T>(p: Promise<T>, ms: number, fallback: T): Promise<T> {
  return Promise.race([p, new Promise<T>((resolve) => setTimeout(() => resolve(fallback), ms))])
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return withTimeout(
    new Promise((resolve) => {
      const img = new Image()
      img.onload = () => resolve(img)
      img.onerror = () => resolve(null)
      img.src = src
    }),
    3000,
    null
  )
}

/** Split text into lines that fit `width`. */
function wrap(ctx: CanvasRenderingContext2D, text: string, width: number): string[] {
  const out: string[] = []
  for (const para of text.split("\n")) {
    let line = ""
    for (const word of para.split(" ")) {
      const next = line ? `${line} ${word}` : word
      if (line && ctx.measureText(next).width > width) {
        out.push(line)
        line = word
      } else line = next
    }
    out.push(line)
  }
  return out
}

export async function receiptImage(data: ReceiptData, shop: ReceiptShop, footer?: string): Promise<Blob> {
  if (document.fonts) await withTimeout(document.fonts.ready.then(() => undefined).catch(() => undefined), 2000, undefined)
  const family = getComputedStyle(document.body).fontFamily || "system-ui, sans-serif"
  // The PNG app icon, not logo.svg: iPhone Safari can fail to draw that SVG onto a canvas.
  const logo = await loadImage("/icons/icon-192.png")

  const canvas = document.createElement("canvas")
  const ctx = canvas.getContext("2d")!
  const inner = W - PAD * 2

  // Run the layout twice: first to measure the height, then to draw.
  const layout = (draw: boolean) => {
    let y = PAD
    const font = (size: number, weight = 400) => (ctx.font = `${weight} ${size}px ${family}`)
    const center = (text: string, size: number, color: string, weight = 400, gap = 6) => {
      font(size, weight)
      for (const l of wrap(ctx, text, inner)) {
        y += size
        if (draw) {
          ctx.fillStyle = color
          ctx.textAlign = "center"
          ctx.fillText(l, W / 2, y)
        }
        y += gap
      }
    }
    const pair = (left: string, right: string, size = 14, leftColor = MUTED, weight = 400, rightColor = INK) => {
      font(size, weight)
      const rightW = ctx.measureText(right).width
      const lines = wrap(ctx, left, inner - rightW - 12)
      lines.forEach((l, i) => {
        y += size
        if (draw) {
          ctx.textAlign = "left"
          ctx.fillStyle = leftColor
          ctx.fillText(l, PAD, y)
          if (i === 0) {
            ctx.textAlign = "right"
            ctx.fillStyle = rightColor
            ctx.fillText(right, W - PAD, y)
          }
        }
        y += 7
      })
    }
    const dashed = () => {
      y += 8
      if (draw) {
        ctx.strokeStyle = LINE
        ctx.lineWidth = 1
        ctx.setLineDash([5, 4])
        ctx.beginPath()
        ctx.moveTo(PAD, y + 0.5)
        ctx.lineTo(W - PAD, y + 0.5)
        ctx.stroke()
        ctx.setLineDash([])
      }
      y += 14
    }

    if (logo) {
      const s = 64
      if (draw) {
        ctx.save()
        ctx.beginPath()
        ctx.arc(W / 2, y + s / 2, s / 2, 0, Math.PI * 2)
        ctx.clip()
        ctx.drawImage(logo, W / 2 - s / 2, y, s, s)
        ctx.restore()
      }
      y += s + 10
    }
    center(shop.name, 19, INK, 700, 6)
    if (shop.registration) center(shop.registration, 12, MUTED, 400, 4)
    if (shop.address) center(shop.address, 12, MUTED, 400, 4)
    if (shop.phone) center(`WhatsApp ${shop.phone}`, 12, MUTED, 400, 4)
    y += 6
    center(`✓ Paid · ${data.paidBy}`, 15, GREEN, 600, 4)
    if (data.refundBadge) center(data.refundBadge, 13, "#7A5200", 600, 4)

    dashed()
    pair("Receipt no.", data.number, 13, MUTED, 400)
    pair("Date", data.when, 13)
    pair("Customer", data.customer, 13)
    if (data.pet) pair("Pet", data.pet, 13)
    if (data.servedBy) pair("Served by", data.servedBy, 13)

    dashed()
    for (const l of data.lines) pair(`${l.no}. ${l.text}`, l.amount, 14, INK)

    dashed()
    for (const s of data.sums) pair(s.label, s.amount, 14)
    y += 4
    pair("Total", data.total, 20, INK, 700)
    pair("Paid by", data.paidBy, 13)

    if (data.refunds.length) {
      dashed()
      for (const r of data.refunds) pair(r.text, r.amount, 13)
      pair("After refunds", data.afterRefunds ?? "", 15, INK, 700)
    }

    dashed()
    center(footer || "Thank you for visiting!", 13, MUTED, 400, 4)
    return y + PAD - 4
  }

  const height = Math.ceil(layout(false))
  canvas.width = W * SCALE
  canvas.height = height * SCALE
  ctx.scale(SCALE, SCALE)
  ctx.fillStyle = "#FFFFFF"
  ctx.fillRect(0, 0, W, height)
  layout(true)

  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Could not make the picture"))), "image/png")
  )
}
