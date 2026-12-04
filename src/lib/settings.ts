// Settings (owner only): read and save shop settings, prices, rooms, staff.
import type { ServiceRow } from "@/lib/bookings"
import type { PaymentMethod } from "@/lib/checkout"
import type { PetSize } from "@/lib/pets"
import { formatPhone } from "@/lib/phone"
import { getSupabase } from "@/lib/supabase/client"

export type ShopDetails = {
  name: string
  tagline: string
  phone_e164: string
  address: string
  /** Company registration, e.g. "SSM 202603159930 (003861618-U)" — shown on receipts */
  registration?: string
}
export type HotelTimes = { check_in: string; check_out: string }
export type WhatsAppSettings = { reminder_send_time: string; reminder_days_before: number }
export type MemberDiscounts = { vip: number; vvip: number }
/** Printed receipt width: 58mm or 80mm receipt printer roll, or A4 paper. */
export type ReceiptPaper = "58" | "80" | "a4"
export type ReceiptSettings = { footer: string; paper: ReceiptPaper }
export const DEFAULT_RECEIPT: ReceiptSettings = { footer: "", paper: "80" }

/** One row of the settings table, by key. */
export async function getSetting<T>(key: string, fallback: T): Promise<T> {
  const { data, error } = await getSupabase().from("settings").select("value").eq("key", key).maybeSingle()
  if (error) throw error
  return data?.value == null ? fallback : typeof fallback === "object" && fallback !== null ? { ...fallback, ...(data.value as object) } : (data.value as T)
}

/** Save one setting (adds it if it is new). */
export async function saveSetting(key: string, value: unknown): Promise<void> {
  const { error } = await getSupabase()
    .from("settings")
    .upsert({ key, value, updated_at: new Date().toISOString() }, { onConflict: "key" })
  if (error) throw error
}

// ---- Services & prices ------------------------------------------------------

export type ServiceFull = ServiceRow & { active: boolean }

export async function listAllServices(): Promise<ServiceFull[]> {
  const { data, error } = await getSupabase()
    .from("services")
    .select("id, kind, name, size, price, duration_min, active")
    .order("kind")
    .order("price")
  if (error) throw error
  return (data ?? []) as ServiceFull[]
}

export async function updateService(id: string, patch: Partial<Omit<ServiceFull, "id">>): Promise<void> {
  const { error } = await getSupabase().from("services").update(patch).eq("id", id)
  if (error) throw error
}

export async function addService(row: {
  kind: "bath" | "addon" | "product" | "other"
  name: string
  price: number
  /** Bath only */
  size?: PetSize
  duration_min?: number
}): Promise<void> {
  const { error } = await getSupabase().from("services").insert(row)
  if (error) throw error
}

// ---- Rooms --------------------------------------------------------------------

export type RoomType = { id: string; code: PetSize; label: string; price_per_night: number; active: boolean }
export type RoomFull = { id: string; code: string; active: boolean; sort_order: number; room_type_id: string }

export async function listRoomTypes(): Promise<RoomType[]> {
  const { data, error } = await getSupabase().from("room_types").select("id, code, label, price_per_night, active")
  if (error) throw error
  const order: PetSize[] = ["small", "medium", "large", "cat"]
  return ((data ?? []) as RoomType[]).sort(
    (a, b) => order.indexOf(a.code) - order.indexOf(b.code) || Number(a.price_per_night) - Number(b.price_per_night) || a.label.localeCompare(b.label)
  )
}

export async function updateRoomType(id: string, patch: Partial<Pick<RoomType, "code" | "label" | "price_per_night" | "active">>): Promise<void> {
  const { error } = await getSupabase().from("room_types").update(patch).eq("id", id)
  if (error) throw error
}

export async function addRoomType(row: { code: PetSize; label: string; price_per_night: number }): Promise<void> {
  const { error } = await getSupabase().from("room_types").insert(row)
  if (error) throw error
}

export async function listAllRooms(): Promise<RoomFull[]> {
  const { data, error } = await getSupabase().from("rooms").select("id, code, active, sort_order, room_type_id").order("sort_order")
  if (error) throw error
  return (data ?? []) as RoomFull[]
}

export async function addRoom(code: string, room_type_id: string, sort_order: number): Promise<void> {
  const { error } = await getSupabase().from("rooms").insert({ code, room_type_id, sort_order })
  if (error) throw error
}

export async function updateRoom(id: string, patch: Partial<Pick<RoomFull, "code" | "active" | "room_type_id">>): Promise<void> {
  const { error } = await getSupabase().from("rooms").update(patch).eq("id", id)
  if (error) throw error
}

// ---- Staff & PIN ----------------------------------------------------------------

export type StaffFull = { id: string; name: string; role: "owner" | "staff"; active: boolean; created_at: string }

export async function listAllStaff(): Promise<StaffFull[]> {
  const { data, error } = await getSupabase().rpc("list_staff")
  if (error) throw error
  return (data ?? []) as StaffFull[]
}

export async function changeMyPin(current: string, next: string) {
  const { error } = await getSupabase().rpc("change_my_pin", { p_current: current, p_new: next })
  if (error) throw error
}

export async function addStaff(name: string, role: "owner" | "staff", pin: string) {
  const { error } = await getSupabase().rpc("add_staff", { p_name: name, p_role: role, p_pin: pin })
  if (error) throw error
}

export async function updateStaff(id: string, name: string, role: "owner" | "staff", active: boolean) {
  const { error } = await getSupabase().rpc("update_staff", { p_id: id, p_name: name, p_role: role, p_active: active })
  if (error) throw error
}

export async function resetStaffPin(id: string, pin: string) {
  const { error } = await getSupabase().rpc("reset_staff_pin", { p_id: id, p_pin: pin })
  if (error) throw error
}

// ---- WhatsApp log -----------------------------------------------------------------

export type MessageRow = {
  id: string
  template: string
  to_phone: string
  status: "queued" | "sent" | "failed"
  error: string | null
  sent_at: string | null
  created_at: string
}

export async function listMessages(): Promise<MessageRow[]> {
  const { data, error } = await getSupabase()
    .from("message_log")
    .select("id, template, to_phone, status, error, sent_at, created_at")
    .order("created_at", { ascending: false })
    .limit(50)
  if (error) throw error
  return (data ?? []) as MessageRow[]
}

export async function retryMessage(id: string) {
  const { error } = await getSupabase().rpc("retry_message", { p_id: id })
  if (error) throw error
}

// ---- Payment methods ----------------------------------------------------------------

export type PaymentMethodSettings = Record<PaymentMethod, boolean>
export const ALL_METHODS_ON: PaymentMethodSettings = { cash: true, card: true, duitnow_qr: true, tng: true }

// ---- Export (Data & backup) -----------------------------------------------------------

/** Turn rows into a CSV file (Excel / Google Sheets can open it). */
export function toCsv(rows: Record<string, unknown>[]): string {
  if (rows.length === 0) return ""
  const headers = Object.keys(rows[0])
  const cell = (v: unknown) => {
    let s = v == null ? "" : typeof v === "object" ? JSON.stringify(v) : String(v)
    // Cells starting with = + - @ could run as formulas in Excel: keep them as text
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  // ﻿ tells Excel the file is UTF-8, so Chinese names show correctly
  return "﻿" + [headers.join(","), ...rows.map((r) => headers.map((h) => cell(r[h])).join(","))].join("\r\n")
}

export const EXPORTS = {
  customers: { label: "Customers", table: "customers", select: "name, phone_e164, member_level, points, notes, created_at" },
  pets: {
    label: "Pets",
    table: "pets",
    select: "name, species, breed, sex, birth_date, weight_kg, size, neutered, allergies, behaviour_notes, care_notes, created_at, customer:customer_id(name, phone_e164)",
  },
  bookings: {
    label: "Bookings",
    table: "bookings",
    select: "kind, status, start_at, end_at, nights, base_price, notes, cancel_reason, cancel_note, created_at, pet:pet_id(name), customer:customer_id(name, phone_e164), room:room_id(code)",
  },
  stock: {
    label: "Stock (batches with expiry dates)",
    table: "stock_batches",
    select: "qty_left, qty_received, expiry_date, received_at, note, product:service_id(name)",
  },
  payments: {
    label: "Payments",
    table: "invoices",
    select: "invoice_no, paid_at, subtotal, discount, total, payment_method, customer:customer_id(name, phone_e164), invoice_lines(description, qty, unit_price, amount)",
  },
  refunds: {
    label: "Refunds (credit notes)",
    table: "credit_notes",
    select:
      "credit_no, refunded_at, amount, refund_method, reason, note, restocked, invoice:invoice_id(invoice_no), customer:customer_id(name, phone_e164), credit_note_lines(description, qty, amount)",
  },
} as const

export type ExportKey = keyof typeof EXPORTS

export async function exportRows(key: ExportKey): Promise<Record<string, unknown>[]> {
  const e = EXPORTS[key]
  const { data, error } = await getSupabase()
    .from(e.table as string)
    .select(e.select as string)
    .limit(50000)
  if (error) throw error
  // Flatten "customer: {name, phone_e164}" into "customer_name", "customer_phone_e164"
  return ((data ?? []) as unknown as Record<string, unknown>[]).map((row) => {
    const flat: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(row)) {
      if (v && typeof v === "object" && !Array.isArray(v) && k !== "care_notes") {
        for (const [k2, v2] of Object.entries(v as Record<string, unknown>)) flat[`${k}_${k2}`] = v2
      } else flat[k] = v
    }
    // Phones as 012-345 6789 (Excel would treat "+60..." as a formula)
    for (const k of Object.keys(flat)) {
      if (k.endsWith("phone_e164") && typeof flat[k] === "string") {
        flat[k.replace("phone_e164", "phone")] = formatPhone(flat[k] as string)
        delete flat[k]
      }
    }
    return flat
  })
}

export function settingsErrorMessage(error: { code?: string; message?: string }) {
  if (error.code === "23505") return "That name is already used."
  if (error.code === "42501") return error.message?.includes("owner") ? "Only the owner can do this." : "Only the owner can change settings."
  if (error.code === "P0001" && error.message) return error.message + "."
  return "Could not save. Check the internet connection and try again."
}
