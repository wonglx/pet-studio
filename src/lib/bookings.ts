// Bookings: labels, types, and reading / saving bookings in Supabase.
import type { MemberLevel } from "@/lib/customers"
import type { AvatarIcon, PetSize, Species } from "@/lib/pets"
import type { Staff } from "@/lib/staff"
import { getSupabase } from "@/lib/supabase/client"
import type { TagColor } from "@/lib/tag-colors"
import type { DayKey } from "@/lib/time"

export const BOOKING_STATUS_LABEL = {
  pending: "Pending",
  confirmed: "Confirmed",
  in_progress: "In progress",
  done: "Done",
  checked_out: "Checked out",
  cancelled: "Cancelled",
} as const

export type BookingStatus = keyof typeof BOOKING_STATUS_LABEL

export const CANCEL_REASON_LABEL = {
  customer_late: "Customer late",
  customer_asked: "Customer asked",
  no_show: "No-show",
  pet_unwell: "Pet unwell",
  shop_closed: "Shop closed",
  other: "Other",
} as const

export type CancelReason = keyof typeof CANCEL_REASON_LABEL

export const MOVE_REASON_LABEL = {
  customer_late: "Customer late",
  customer_asked: "Customer asked",
  shop: "Shop's choice",
  other: "Other",
} as const

export type MoveReason = keyof typeof MOVE_REASON_LABEL

/** Statuses that hold a room / time slot (cancelled and checked-out don't). */
export const ACTIVE_STATUSES: BookingStatus[] = ["pending", "confirmed", "in_progress"]

// ---------------------------------------------------------------------------
// Types

export type Booking = {
  id: string
  kind: "bath" | "hotel"
  status: BookingStatus
  start_at: string
  end_at: string
  staff_id: string | null
  room_id: string | null
  tag_color: TagColor | null
  notes: string | null
  whatsapp_reminder: boolean
  reminder_sent_at: string | null
  base_price: number
  nights: number | null
  /** Hotel: nights already paid (a paid stay that got longer owes nights - paid_nights) */
  paid_nights: number | null
  /** Bath bookings: which bath was chosen */
  bath_service_id: string | null
  bath: { id: string; name: string; duration_min: number | null } | null
  cancel_reason: CancelReason | null
  cancel_note: string | null
  cancelled_at: string | null
  /** Set once the time was changed: the time it had before the first change */
  original_start_at: string | null
  original_end_at: string | null
  move_reason: MoveReason | null
  /** Receipts for this booking (paid bookings can't be cancelled or moved) */
  invoices: { id: string }[]
  pet: {
    id: string
    name: string
    breed: string | null
    species: Species
    size: PetSize
    allergies: string | null
    behaviour_notes: string | null
    avatar_icon: AvatarIcon
    avatar_color: TagColor
  }
  customer: { id: string; name: string; phone_e164: string; member_level: MemberLevel }
  staff: { name: string } | null
  room: { code: string } | null
  booking_addons: { price: number; service: { id: string; name: string } }[]
}

export type ServiceRow = {
  id: string
  kind: "bath" | "addon" | "product" | "other"
  name: string
  size: PetSize | null
  price: number
  duration_min: number | null
}

export type RoomRow = {
  id: string
  code: string
  sort_order: number
  room_type: { id: string; code: PetSize; label: string; price_per_night: number }
}

export type OpeningHours = Record<DayKey, { open: string; close: string; closed?: boolean }>

export type BookingSetup = {
  staff: Staff[]
  services: ServiceRow[]
  rooms: RoomRow[]
  hotelTimes: { check_in: string; check_out: string }
  openingHours: OpeningHours
}

/** A pet in the New Booking pet list, with its owner. */
export type PickPet = {
  id: string
  name: string
  species: Species
  breed: string | null
  size: PetSize
  birth_date: string | null
  allergies: string | null
  behaviour_notes: string | null
  avatar_icon: AvatarIcon
  avatar_color: TagColor
  tag_color: TagColor | null
  created_at: string
  customer: { id: string; name: string; phone_e164: string; member_level: MemberLevel }
}

// ---------------------------------------------------------------------------
// Reading

const BOOKING_SELECT =
  "id, kind, status, start_at, end_at, staff_id, room_id, tag_color, notes, whatsapp_reminder, reminder_sent_at, " +
  "base_price, nights, paid_nights, bath_service_id, cancel_reason, cancel_note, cancelled_at, original_start_at, original_end_at, move_reason, " +
  "bath:bath_service_id(id, name, duration_min), " +
  "pet:pet_id(id, name, breed, species, size, allergies, behaviour_notes, avatar_icon, avatar_color), " +
  "customer:customer_id(id, name, phone_e164, member_level), " +
  "staff:staff_id(name), room:room_id(code), " +
  "booking_addons(price, service:service_id(id, name)), invoices(id)"

/** Bookings that overlap [fromIso, toIso). */
export async function listBookings(fromIso: string, toIso: string): Promise<Booking[]> {
  const { data, error } = await getSupabase()
    .from("bookings")
    .select(BOOKING_SELECT)
    .lt("start_at", toIso)
    .gt("end_at", fromIso)
    .order("start_at")
    .limit(2000)
  if (error) throw error
  return (data ?? []) as unknown as Booking[]
}

export async function getBooking(id: string): Promise<Booking | null> {
  const { data, error } = await getSupabase().from("bookings").select(BOOKING_SELECT).eq("id", id).maybeSingle()
  if (error) throw error
  return data as unknown as Booking | null
}

/** Active hotel stays overlapping [fromIso, toIso), for room availability. */
export async function listRoomStays(fromIso: string, toIso: string) {
  const { data, error } = await getSupabase()
    .from("bookings")
    .select("id, room_id, start_at, end_at")
    .eq("kind", "hotel")
    .in("status", ACTIVE_STATUSES)
    .lt("start_at", toIso)
    .gt("end_at", fromIso)
  if (error) throw error
  return (data ?? []) as { id: string; room_id: string; start_at: string; end_at: string }[]
}

const DEFAULT_HOURS = { open: "10:00", close: "18:00" }

/** Everything the calendar and New Booking need from Settings. */
export async function getBookingSetup(): Promise<BookingSetup> {
  const supabase = getSupabase()
  const [staff, services, rooms, settings] = await Promise.all([
    supabase.from("staff").select("id, name, role").eq("active", true).order("role").order("name"),
    supabase.from("services").select("id, kind, name, size, price, duration_min").eq("active", true).order("price"),
    supabase
      .from("rooms")
      .select("id, code, sort_order, room_type:room_type_id(id, code, label, price_per_night)")
      .eq("active", true)
      .order("sort_order"),
    supabase.from("settings").select("key, value").in("key", ["hotel_times", "opening_hours"]),
  ])
  for (const r of [staff, services, rooms, settings]) if (r.error) throw r.error
  const byKey = Object.fromEntries((settings.data ?? []).map((s) => [s.key, s.value]))
  const days: DayKey[] = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"]
  const hours = (byKey.opening_hours ?? {}) as Partial<OpeningHours>
  return {
    staff: (staff.data ?? []) as Staff[],
    services: (services.data ?? []) as ServiceRow[],
    rooms: (rooms.data ?? []) as unknown as RoomRow[],
    hotelTimes: { check_in: "15:00", check_out: "12:00", ...(byKey.hotel_times ?? {}) },
    openingHours: Object.fromEntries(days.map((d) => [d, hours[d] ?? DEFAULT_HOURS])) as OpeningHours,
  }
}

/** All pets with their owner, for the New Booking pet list. */
export async function listPickPets(): Promise<PickPet[]> {
  const { data, error } = await getSupabase()
    .from("pets")
    .select(
      "id, name, species, breed, size, birth_date, allergies, behaviour_notes, avatar_icon, avatar_color, tag_color, created_at, " +
        "customer:customer_id(id, name, phone_e164, member_level)"
    )
    .order("name")
    .limit(5000)
  if (error) throw error
  return (data ?? []) as unknown as PickPet[]
}

/** Pet ids from the most recent bookings, newest first (for the "Recent" tab). */
export async function listRecentPetIds(): Promise<string[]> {
  const { data, error } = await getSupabase()
    .from("bookings")
    .select("pet_id")
    .order("created_at", { ascending: false })
    .limit(200)
  if (error) throw error
  return [...new Set((data ?? []).map((r) => r.pet_id as string))]
}

// ---------------------------------------------------------------------------
// Saving

export type BookingInput = {
  pet_id: string
  kind: "bath" | "hotel"
  staff_id: string | null
  room_id: string | null
  start_at: string
  end_at: string
  nights: number | null
  addon_ids: string[]
  tag_color: TagColor
  notes: string
  whatsapp_reminder: boolean
  /** Bath only: which bath (null = cheapest one for the pet's size) */
  bath_service_id: string | null
}

function rpcArgs(input: BookingInput) {
  return {
    p_pet_id: input.pet_id,
    p_kind: input.kind,
    p_staff_id: input.staff_id,
    p_room_id: input.room_id,
    p_start_at: input.start_at,
    p_end_at: input.end_at,
    p_nights: input.nights,
    p_addon_ids: input.addon_ids,
    p_tag_color: input.tag_color,
    p_notes: input.notes,
    p_whatsapp_reminder: input.whatsapp_reminder,
    p_bath_service_id: input.kind === "bath" ? input.bath_service_id : null,
  }
}

export async function createBooking(input: BookingInput): Promise<string> {
  const { data, error } = await getSupabase().rpc("create_booking", rpcArgs(input))
  if (error) throw error
  return data as string
}

export async function updateBooking(id: string, input: BookingInput): Promise<void> {
  const { error } = await getSupabase().rpc("update_booking", { p_id: id, ...rpcArgs(input) })
  if (error) throw error
}

export async function setBookingStatus(id: string, status: "confirmed" | "in_progress" | "done"): Promise<void> {
  const { error } = await getSupabase().from("bookings").update({ status }).eq("id", id)
  if (error) throw error
}

export async function cancelBooking(id: string, reason: CancelReason, note: string, notify: boolean) {
  const { error } = await getSupabase().rpc("cancel_booking", {
    p_id: id,
    p_reason: reason,
    p_note: note,
    p_notify: notify,
  })
  if (error) throw error
}

/** Move a booking (customer late, leaving early, staying longer). Hotel: nights and price are worked out again. */
export async function changeBookingTime(id: string, startIso: string, endIso: string, nights: number | null, reason: MoveReason) {
  const { error } = await getSupabase().rpc("change_booking_time", {
    p_id: id,
    p_start_at: startIso,
    p_end_at: endIso,
    p_nights: nights,
    p_reason: reason,
  })
  if (error) throw error
}

export async function restoreBooking(id: string) {
  const { error } = await getSupabase().rpc("restore_booking", { p_id: id })
  if (error) throw error
}

/** Friendly message for booking errors. */
export function bookingErrorMessage(error: { code?: string; message?: string }): string {
  if (error.code === "23P01") return "That room is already booked for these dates. Choose another room or other dates."
  if (error.code === "42501")
    return error.message?.includes("owner")
      ? "Only the owner can do this."
      : "The iPad is locked. Unlock it with your PIN and try again."
  if (error.code === "P0001" && error.message) return error.message + "."
  return "Could not save. Check the internet connection and try again."
}

// ---------------------------------------------------------------------------
// Prices (shown on screen; the database works out the same numbers when saving)

/** The baths offered for a pet size (cheapest first). */
export function bathsFor(services: ServiceRow[], size: PetSize) {
  return services.filter((s) => s.kind === "bath" && s.size === size).sort((a, b) => Number(a.price) - Number(b.price))
}

/** "Confirmed · Reminder sent", "In progress", ... */
export function statusText(b: Pick<Booking, "status" | "reminder_sent_at">): string {
  const label = BOOKING_STATUS_LABEL[b.status]
  return b.status === "confirmed" && b.reminder_sent_at ? `${label} · Reminder sent` : label
}

/** Hotel stay that was paid and then made longer: the nights still to pay (0 = nothing owed). */
export function extraNightsOwed(b: Pick<Booking, "kind" | "nights" | "paid_nights" | "invoices">): number {
  if (b.kind !== "hotel" || !b.invoices?.length) return 0
  return Math.max((b.nights ?? 1) - (b.paid_nights ?? b.nights ?? 1), 0)
}

/** Hotel stay that was paid and then made shorter: the nights paid but no longer used. */
export function nightsOverpaid(b: Pick<Booking, "kind" | "nights" | "paid_nights" | "invoices">): number {
  if (b.kind !== "hotel" || !b.invoices?.length || b.paid_nights == null) return 0
  return Math.max(b.paid_nights - (b.nights ?? 1), 0)
}

export function bookingTotal(b: Pick<Booking, "base_price" | "booking_addons">): number {
  return Number(b.base_price) + b.booking_addons.reduce((sum, a) => sum + Number(a.price), 0)
}

/** WhatsApp reminders sent today (Malaysia time), for the Home stat card. */
export async function countRemindersSentToday(todayStartIso: string, tomorrowStartIso: string): Promise<number> {
  const { count, error } = await getSupabase()
    .from("message_log")
    .select("id", { count: "exact", head: true })
    .eq("template", "booking_reminder")
    .eq("status", "sent")
    .gte("sent_at", todayStartIso)
    .lt("sent_at", tomorrowStartIso)
  if (error) throw error
  return count ?? 0
}
