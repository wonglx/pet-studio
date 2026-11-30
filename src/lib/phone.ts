// Phone numbers are stored as E.164 (+60123456789) and shown the Malaysian
// way (012-345 6789). See CLAUDE.md section 1.

/**
 * Turn what staff type into E.164, or null if it doesn't look like a phone.
 * Accepts: 012-345 6789, 0123456789, 60123456789, +60 12-345 6789,
 * and other countries when typed with "+" (e.g. +65 9123 4567).
 */
export function toE164(input: string): string | null {
  const trimmed = input.trim()
  const digits = trimmed.replace(/\D/g, "")
  if (!digits) return null

  let e164: string
  if (trimmed.startsWith("+")) e164 = "+" + digits
  else if (digits.startsWith("60")) e164 = "+" + digits
  else if (digits.startsWith("0")) e164 = "+60" + digits.slice(1)
  else e164 = "+60" + digits // e.g. "123456789"

  return /^\+[1-9][0-9]{7,14}$/.test(e164) ? e164 : null
}

/** +60123456789 -> 012-345 6789 ; +601123456789 -> 011-2345 6789 ; others unchanged. */
export function formatPhone(e164: string): string {
  if (!e164.startsWith("+60")) return e164
  const local = "0" + e164.slice(3) // 0123456789
  if (/^01\d{8}$/.test(local)) return `${local.slice(0, 3)}-${local.slice(3, 6)} ${local.slice(6)}`
  if (/^01\d{9}$/.test(local)) return `${local.slice(0, 3)}-${local.slice(3, 7)} ${local.slice(7)}`
  if (/^0\d{8,9}$/.test(local)) return `${local.slice(0, 2)}-${local.slice(2, local.length - 4)} ${local.slice(-4)}`
  return local
}

/** Shown phone, or "" when there is none (walk-ins). */
export function phoneText(e164: string | null | undefined): string {
  return e164 ? formatPhone(e164) : ""
}

/** Link that opens a WhatsApp chat with this number (no API, just the WhatsApp app). */
export function whatsappLink(e164: string): string {
  return `https://wa.me/${e164.replace(/\D/g, "")}`
}

/** Digits used for searching: both "60123..." and "0123..." forms. */
export function phoneSearchText(e164: string): string {
  const digits = e164.replace(/\D/g, "")
  return digits.startsWith("60") ? `${digits} 0${digits.slice(2)}` : digits
}
