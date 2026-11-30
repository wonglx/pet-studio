// Pet Hotel timeline: where each stay bar goes, how it looks, and the stats.
import type { BookingStatus } from "@/lib/bookings"
import { addDays, daysBetween, klDate, shortDate, toIso } from "@/lib/time"

export type Stay = {
  id: string
  room_id: string | null
  status: BookingStatus
  start_at: string
  end_at: string
  nights: number | null
}

const ACTIVE: BookingStatus[] = ["pending", "confirmed", "in_progress"]

/**
 * Bar position inside `dayCount` days (default a 7-day week) starting at `monday` (Malaysia time), as
 * percentages of the week's width. Stays that start before / end after the
 * week are cut at the edge (`cutStart` / `cutEnd`). Null if not in this week.
 */
export function barGeometry(stay: Pick<Stay, "start_at" | "end_at">, monday: string, dayCount = 7) {
  const weekStart = Date.parse(toIso(monday, "00:00"))
  const weekEnd = Date.parse(toIso(addDays(monday, dayCount), "00:00"))
  const start = Date.parse(stay.start_at)
  const end = Date.parse(stay.end_at)
  if (end <= weekStart || start >= weekEnd) return null
  const span = weekEnd - weekStart
  const from = Math.max(start, weekStart)
  const to = Math.min(end, weekEnd)
  return {
    leftPct: ((from - weekStart) / span) * 100,
    widthPct: ((to - from) / span) * 100,
    cutStart: start < weekStart,
    cutEnd: end > weekEnd,
  }
}

/** Position of "now" in the week (percent), or null if now is not in this week. */
export function nowPct(monday: string, now: Date = new Date(), dayCount = 7): number | null {
  const weekStart = Date.parse(toIso(monday, "00:00"))
  const weekEnd = Date.parse(toIso(addDays(monday, dayCount), "00:00"))
  const t = now.getTime()
  if (t < weekStart || t >= weekEnd) return null
  return ((t - weekStart) / (weekEnd - weekStart)) * 100
}

/**
 * How a stay bar looks:
 *  - "current": checked in, or due to have arrived (colour tag fill)
 *  - "future":  booked, not started yet (white bar, dashed border)
 *  - "done":    checked out or finished (grey)
 *  - "cancelled"
 */
export function stayLook(stay: Pick<Stay, "status" | "start_at">, now: Date = new Date()) {
  if (stay.status === "cancelled") return "cancelled" as const
  if (stay.status === "checked_out" || stay.status === "done") return "done" as const
  if (stay.status === "in_progress") return "current" as const
  return Date.parse(stay.start_at) > now.getTime() ? ("future" as const) : ("current" as const)
}

/** "26/11 – 30/11 · 4 nights" */
export function stayLabel(stay: Pick<Stay, "start_at" | "end_at" | "nights">) {
  const from = klDate(stay.start_at)
  const to = klDate(stay.end_at)
  const nights = stay.nights ?? Math.max(daysBetween(from, to), 1)
  return `${shortDate(from)} – ${shortDate(to)} · ${nights} night${nights === 1 ? "" : "s"}`
}

/**
 * The 4 stat cards. "Staying tonight" = rooms with an active stay that runs
 * past midnight tonight. "Check-outs today" = stays (not cancelled) ending today.
 */
export function hotelStats(roomIds: string[], stays: Stay[], today: string) {
  const midnight = toIso(addDays(today, 1), "00:00")
  const occupied = new Set(
    stays
      .filter((s) => s.room_id && ACTIVE.includes(s.status) && s.start_at < midnight && s.end_at > midnight)
      .map((s) => s.room_id as string)
  )
  const stayingTonight = roomIds.filter((id) => occupied.has(id)).length
  const checkoutsToday = stays.filter((s) => s.status !== "cancelled" && klDate(s.end_at) === today).length
  return {
    rooms: roomIds.length,
    stayingTonight,
    checkoutsToday,
    empty: roomIds.length - stayingTonight,
  }
}
