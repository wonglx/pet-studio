// Date and time helpers, all in Malaysia time (Asia/Kuala_Lumpur, UTC+8,
// no daylight saving). Dates are plain "YYYY-MM-DD" strings and times are
// "HH:MM" strings, so there are no time-zone surprises on the iPad.

const TZ = "Asia/Kuala_Lumpur"
const dateFmt = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" })
const timeFmt = new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hourCycle: "h23" })

export type DayKey = "mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun"
const DAY_KEYS: DayKey[] = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"]

/** Malaysia date of a moment, "2026-11-28" */
export function klDate(at: Date | string = new Date()): string {
  return dateFmt.format(new Date(at))
}

/** Malaysia time of a moment, "15:00" */
export function klTime(at: Date | string): string {
  return timeFmt.format(new Date(at))
}

/** Malaysia date + time -> ISO moment (UTC) for the database */
export function toIso(date: string, time: string): string {
  return new Date(`${date}T${time}:00+08:00`).toISOString()
}

/** "2026-11-28" + 3 days */
export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

/** Whole days from a to b (b later = positive) */
export function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000)
}

export function dayKey(date: string): DayKey {
  return DAY_KEYS[new Date(`${date}T00:00:00Z`).getUTCDay()]
}

/** Monday of the week that contains this date */
export function mondayOf(date: string): string {
  const dow = new Date(`${date}T00:00:00Z`).getUTCDay() // 0 = Sunday
  return addDays(date, dow === 0 ? -6 : 1 - dow)
}

/** First day of the month, "2026-11-01" */
export function monthStart(date: string): string {
  return date.slice(0, 8) + "01"
}

/** "15:30" -> 930 */
export function minutes(time: string): number {
  const [h, m] = time.split(":").map(Number)
  return h * 60 + m
}

/** 930 -> "15:30" */
export function hhmm(totalMinutes: number): string {
  const h = Math.floor(totalMinutes / 60)
  const m = totalMinutes % 60
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`
}

/** Minutes since midnight (Malaysia) of a moment */
export function klMinutes(at: Date | string): number {
  return minutes(klTime(at))
}

/** "Sat 28" style label parts for a date string */
export function dayLabel(date: string): { weekday: string; day: number; month: string } {
  const d = new Date(`${date}T12:00:00+08:00`)
  return {
    weekday: new Intl.DateTimeFormat("en-GB", { timeZone: TZ, weekday: "short" }).format(d),
    day: Number(date.slice(8, 10)),
    month: new Intl.DateTimeFormat("en-GB", { timeZone: TZ, month: "short" }).format(d),
  }
}

/** "28/11" */
export function shortDate(date: string): string {
  return `${Number(date.slice(8, 10))}/${Number(date.slice(5, 7))}`
}

/**
 * Hotel nights (CLAUDE.md section 6): calendar nights between check-in and
 * check-out date. Checking out after the set check-out time (default 12:00)
 * counts as one more night ("late"); staff may choose not to charge it.
 */
export function hotelNights(
  checkInDate: string,
  checkOutDate: string,
  checkOutTime: string,
  standardCheckOut: string
): { nights: number; late: boolean } {
  const base = Math.max(daysBetween(checkInDate, checkOutDate), 0)
  const late = minutes(checkOutTime) > minutes(standardCheckOut)
  return { nights: Math.max(base + (late ? 1 : 0), 1), late }
}

/** Time slots between open and close, every `step` minutes, that leave room for `duration`. */
export function timeSlots(open: string, close: string, duration: number, step = 30): string[] {
  const slots: string[] = []
  for (let t = minutes(open); t + duration <= minutes(close); t += step) slots.push(hhmm(t))
  return slots
}
