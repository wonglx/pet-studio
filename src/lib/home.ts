// Home dashboard: greeting, today's list and who is in each hotel room.
import type { BookingStatus } from "@/lib/bookings"
import { addDays, klDate, toIso } from "@/lib/time"

type Item = {
  id: string
  kind: "bath" | "hotel"
  status: BookingStatus
  start_at: string
  end_at: string
  room_id: string | null
}

const ACTIVE: BookingStatus[] = ["pending", "confirmed", "in_progress"]

/** "Good morning" before 12:00, "Good afternoon" before 18:00, then "Good evening" (Malaysia time). */
export function greeting(klHour: number) {
  if (klHour < 12) return "Good morning"
  if (klHour < 18) return "Good afternoon"
  return "Good evening"
}

/** When a booking happens today: bath start, hotel check-in or check-out time. */
export function todayTime(b: Item, today: string): string {
  if (b.kind === "bath") return b.start_at
  return klDate(b.start_at) === today ? b.start_at : b.end_at
}

/**
 * Today's list: baths today and hotel check-ins / check-outs today,
 * not cancelled, in time order.
 */
export function todaysBookings<T extends Item>(bookings: T[], today: string): T[] {
  return bookings
    .filter((b) => b.status !== "cancelled")
    .filter((b) => (b.kind === "bath" ? klDate(b.start_at) === today : klDate(b.start_at) === today || klDate(b.end_at) === today))
    .sort((a, b) => todayTime(a, today).localeCompare(todayTime(b, today)))
}

/**
 * Who is in each room: an active stay that is happening now, or (if none)
 * one that runs past midnight tonight (a pet arriving later today).
 */
export function roomOccupants<T extends Item>(roomIds: string[], stays: T[], today: string, now: Date = new Date()): Map<string, T> {
  const nowIso = now.toISOString()
  const midnight = toIso(addDays(today, 1), "00:00")
  const result = new Map<string, T>()
  for (const id of roomIds) {
    const mine = stays.filter((s) => s.room_id === id && ACTIVE.includes(s.status))
    const current =
      mine.find((s) => s.start_at <= nowIso && s.end_at > nowIso) ??
      mine.find((s) => s.start_at < midnight && s.end_at > midnight)
    if (current) result.set(id, current)
  }
  return result
}
