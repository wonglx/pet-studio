// WhatsApp messages sent BY HAND: the app fills in a saved template and opens
// WhatsApp with the text ready; staff press Send. No Meta account or fees.
import { bookingTotal, type Booking } from "@/lib/bookings"
import { PAYMENT_LABEL, invoiceDiscounts, type Invoice } from "@/lib/checkout"
import { formatDay, formatMoney, formatTime } from "@/lib/format"
import { formatPhone } from "@/lib/phone"
import type { CreditNote } from "@/lib/refunds"
import { getSetting } from "@/lib/settings"
import { getSupabase } from "@/lib/supabase/client"

export type TemplateKey = "confirmation" | "reminder" | "ready" | "receipt" | "refund" | "cancelled" | "moved"

export const TEMPLATE_LABEL: Record<TemplateKey, string> = {
  confirmation: "Booking confirmed",
  reminder: "Reminder (day before)",
  ready: "Ready for pick-up",
  receipt: "Receipt",
  refund: "Refund (credit note)",
  cancelled: "Booking cancelled",
  moved: "Time changed",
}

export const DEFAULT_TEMPLATES: Record<TemplateKey, string> = {
  confirmation: "Hi {owner}, your booking for {pet} at {shop} is confirmed: {service}, {when}. See you!",
  reminder:
    "Hi {owner}, a friendly reminder: {pet}'s {service} at {shop} is tomorrow, {when}. Reply here if you need to change it. Thank you!",
  ready: "Hi {owner}, {pet} is ready for pick-up at {shop}. See you soon!",
  receipt: "Hi {owner}, thank you for visiting {shop}!\n\nReceipt {number}, {date}\n{items}\nTotal paid: {total}\n\nSee you again soon!",
  refund:
    "Hi {owner}, we have refunded {total} to you by {method}.\n\nCredit note {number} for receipt {invoice}, {date}\n{items}\n\nThank you, {shop}",
  cancelled:
    "Hi {owner}, your booking for {pet} ({service}, {when}) at {shop} has been cancelled. Reply here if you would like to book another time.",
  moved: "Hi {owner}, {pet}'s {service} at {shop} has moved to {when}. Reply here if this time doesn't suit you. Thank you!",
}

/** The blanks staff can use in a template, with what they become. */
export const BLANKS = {
  owner: "Owner's name",
  pet: "Pet's name",
  service: "Bath, or Hotel · room",
  when: "Date and time (hotel: check-in – check-out)",
  date: "Date",
  time: "Time",
  total: "Price / amount paid / amount refunded",
  number: "Receipt or credit note number",
  invoice: "Receipt number a refund is for",
  method: "How it was paid / refunded",
  items: "Receipt lines (1., 2., …)",
  shop: "Shop name",
  shop_phone: "Shop phone",
} as const

export type Blank = keyof typeof BLANKS
export type BlankValues = Partial<Record<Blank, string>>

/** Replace {blanks} with values. Known blanks without a value become empty; unknown {words} stay as typed. */
export function fillTemplate(template: string, values: BlankValues): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) => (key in BLANKS ? (values[key as Blank] ?? "") : match))
}

/** Link that opens WhatsApp with this customer's chat and the message typed in. */
export function whatsappSendLink(e164: string, text: string): string {
  return `https://wa.me/${e164.replace(/\D/g, "")}?text=${encodeURIComponent(text)}`
}

export type ShopInfo = { name: string; phone: string }

/** Blank values for a booking. */
export function bookingValues(b: Booking, shop: ShopInfo): BlankValues {
  const when =
    b.kind === "hotel"
      ? `${formatDay(b.start_at)} ${formatTime(b.start_at)} – ${formatDay(b.end_at)} ${formatTime(b.end_at)}`
      : `${formatDay(b.start_at)}, ${formatTime(b.start_at)}`
  return {
    owner: b.customer.name,
    pet: b.pet.name,
    service: b.kind === "hotel" ? `Pet Hotel${b.room ? ` · room ${b.room.code}` : ""}` : "Bath",
    when,
    date: formatDay(b.start_at),
    time: formatTime(b.start_at),
    total: formatMoney(bookingTotal(b)),
    shop: shop.name,
    shop_phone: shop.phone,
  }
}

/** Blank values for a receipt (lines numbered in the receipt's order). */
export function receiptValues(inv: Invoice, petName: string, shop: ShopInfo): BlankValues {
  const items = [...inv.invoice_lines]
    .sort((a, b) => (a.line_no ?? 0) - (b.line_no ?? 0))
    .map((l, i) => `${i + 1}. ${l.description}${Number(l.qty) !== 1 ? ` × ${Number(l.qty)}` : ""} – ${formatMoney(l.amount)}`)
  const off = invoiceDiscounts(inv)
  if (off.member > 0) items.push(`Member discount – ${formatMoney(off.member)}`)
  if (off.extra > 0) items.push(`${off.extraText} – ${formatMoney(off.extra)}`)
  return {
    owner: inv.walkin_name ?? (inv.customer.phone_e164 ? inv.customer.name : ""),
    pet: petName,
    number: inv.invoice_no,
    method: PAYMENT_LABEL[inv.payment_method],
    date: formatDay(inv.paid_at),
    time: formatTime(inv.paid_at),
    total: formatMoney(inv.total),
    items: items.join("\n"),
    shop: shop.name,
    shop_phone: shop.phone,
  }
}

/** Blank values for a credit note (refund). */
export function creditNoteValues(cn: CreditNote, inv: Invoice, petName: string, shop: ShopInfo): BlankValues {
  const items = cn.credit_note_lines.map(
    (l, i) => `${i + 1}. ${l.description}${Number(l.qty) !== 1 ? ` × ${Number(l.qty)}` : ""} – ${formatMoney(l.amount)}`
  )
  return {
    owner: inv.walkin_name ?? (inv.customer.phone_e164 ? inv.customer.name : ""),
    pet: petName,
    number: cn.credit_no,
    invoice: inv.invoice_no,
    method: PAYMENT_LABEL[cn.refund_method],
    date: formatDay(cn.refunded_at),
    time: formatTime(cn.refunded_at),
    total: formatMoney(cn.amount),
    items: items.join("\n"),
    shop: shop.name,
    shop_phone: shop.phone,
  }
}

export type MessageSetup = { templates: Record<TemplateKey, string>; shop: ShopInfo }

let cached: Promise<MessageSetup> | null = null

/** Saved templates (empty ones fall back to the default) and shop details. Cached; reload after saving. */
export function loadMessageSetup(reload = false): Promise<MessageSetup> {
  if (!cached || reload) {
    cached = Promise.all([
      getSetting<Partial<Record<TemplateKey, string>>>("whatsapp_templates", {}),
      getSetting<{ name?: string; phone_e164?: string }>("shop", {}),
    ]).then(([saved, shop]) => ({
      templates: Object.fromEntries(
        (Object.keys(DEFAULT_TEMPLATES) as TemplateKey[]).map((k) => [k, saved[k]?.trim() ? saved[k]! : DEFAULT_TEMPLATES[k]])
      ) as Record<TemplateKey, string>,
      shop: { name: shop.name || "Joey's Pet Studio", phone: shop.phone_e164 ? formatPhone(shop.phone_e164) : "" },
    }))
    cached.catch(() => (cached = null))
  }
  return cached
}

/** Tick a booking's reminder as sent (shows "Reminder sent" and counts on Home). */
export async function markReminderSent(bookingId: string) {
  const { error } = await getSupabase().from("bookings").update({ reminder_sent_at: new Date().toISOString() }).eq("id", bookingId)
  if (error) throw error
}
