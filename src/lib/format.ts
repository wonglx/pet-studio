// Dates, times and money, always in Malaysia time / MYR (CLAUDE.md section 1).

const TZ = "Asia/Kuala_Lumpur"

const dayFormat = new Intl.DateTimeFormat("en-GB", { timeZone: TZ, weekday: "short", day: "numeric", month: "short" })
const longDayFormat = new Intl.DateTimeFormat("en-GB", { timeZone: TZ, day: "numeric", month: "short", year: "numeric" })
const timeFormat = new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
const moneyFormat = new Intl.NumberFormat("en-MY", { minimumFractionDigits: 2, maximumFractionDigits: 2 })

/** "Sat 28 Nov" */
export function formatDay(date: string | Date) {
  return dayFormat.format(new Date(date))
}

/** "28 Nov 2026" */
export function formatLongDate(date: string | Date) {
  return longDayFormat.format(new Date(date))
}

/** "15:00" */
export function formatTime(date: string | Date) {
  return timeFormat.format(new Date(date))
}

/** "RM 56.00" */
export function formatMoney(amount: number | string) {
  return `RM ${moneyFormat.format(Number(amount))}`
}
