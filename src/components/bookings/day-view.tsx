"use client"

import { BookingCard } from "@/components/bookings/booking-card"
import { StaffAvatar } from "@/components/staff/staff-avatar"
import type { Booking } from "@/lib/bookings"
import type { Staff } from "@/lib/staff"
import { hhmm, klMinutes, minutes } from "@/lib/time"

/** Height of one hour on the time grid. */
const HOUR_PX = 80

type Column = { id: string | null; name: string }

/** Put overlapping bookings side by side: returns lane number and lane count per booking. */
function layoutLanes(items: Booking[]) {
  const sorted = [...items].sort((a, b) => a.start_at.localeCompare(b.start_at))
  const laneEnds: string[] = []
  const lane = new Map<string, number>()
  for (const b of sorted) {
    let i = laneEnds.findIndex((end) => end <= b.start_at)
    if (i === -1) {
      i = laneEnds.length
      laneEnds.push(b.end_at)
    } else laneEnds[i] = b.end_at
    lane.set(b.id, i)
  }
  return { lane, lanes: Math.max(laneEnds.length, 1) }
}

/**
 * Day view (lash-app style): one card with the hours down the left and one column
 * per staff member (name pill with avatar) plus "Unassigned". Dashed hour lines,
 * rounded booking blocks placed by start/end time, accent now-line on today.
 */
export function DayView({
  bookings,
  staff,
  open,
  close,
  nowMinutes,
  onOpen,
}: {
  bookings: Booking[]
  staff: Staff[]
  open: string
  close: string
  /** Minutes since midnight if this day is today, else null */
  nowMinutes: number | null
  onOpen: (b: Booking) => void
}) {
  // Whole hours from opening to closing, stretched to fit any booking outside them
  let startMin = minutes(open)
  let endMin = Math.max(minutes(close), startMin + 60)
  for (const b of bookings) {
    startMin = Math.min(startMin, klMinutes(b.start_at))
    endMin = Math.max(endMin, klMinutes(b.end_at))
  }
  const first = Math.floor(startMin / 60) * 60
  const last = Math.ceil(endMin / 60) * 60
  const hours = Array.from({ length: (last - first) / 60 }, (_, i) => first + i * 60)
  const height = hours.length * HOUR_PX
  const y = (m: number) => ((Math.min(Math.max(m, first), last) - first) / 60) * HOUR_PX

  const showNow = nowMinutes != null && nowMinutes >= first && nowMinutes <= last

  const columns: Column[] = staff.map((s) => ({ id: s.id, name: s.name }))
  if (columns.length === 0 || bookings.some((b) => b.staff_id === null)) columns.push({ id: null, name: "Unassigned" })

  return (
    <div className="flex gap-2.5 overflow-x-auto rounded-2xl border border-border bg-card p-3 md:px-4">
      {/* Hours */}
      <div className="relative w-11 shrink-0 pt-[42px]">
        {hours.map((m) => (
          <div key={m} className="-mt-[7px] text-[12px] text-muted-foreground tabular-nums" style={{ height: HOUR_PX }}>
            {hhmm(m)}
          </div>
        ))}
        {showNow ? (
          <span
            aria-label={`Now ${hhmm(nowMinutes!)}`}
            className="absolute left-0 z-10 rounded-md bg-highlight px-1 py-px text-[11px] font-bold text-white tabular-nums"
            style={{ top: 42 + y(nowMinutes!) - 9 }}
          >
            {hhmm(nowMinutes!)}
          </span>
        ) : null}
      </div>

      {columns.map((c) => {
        const items = bookings.filter((b) => b.staff_id === c.id)
        const { lane, lanes } = layoutLanes(items)
        return (
          <div key={c.id ?? "none"} className="flex min-w-[180px] flex-1 flex-col gap-2">
            <div className="flex h-[34px] items-center justify-center gap-2 rounded-[10px] bg-background text-[14px] font-bold">
              {c.id ? <StaffAvatar name={c.name} size={22} /> : null}
              {c.name}
            </div>
            <div className="relative" style={{ height }}>
              {hours.map((m, i) => (
                <div key={m} className="absolute inset-x-0 border-t border-dashed border-border" style={{ top: i * HOUR_PX }} />
              ))}
              {/* Now line: thin soft orange, under the bookings so it never hides a name */}
              {showNow ? (
                <div aria-hidden className="pointer-events-none absolute inset-x-0 flex items-center" style={{ top: y(nowMinutes!) - 4 }}>
                  <span className="size-2 rounded-full bg-highlight/80" />
                  <span className="h-[1.5px] flex-1 bg-highlight/55" />
                </div>
              ) : null}
              {items.map((b) => {
                const top = y(klMinutes(b.start_at)) + 3
                const h = Math.max(y(klMinutes(b.end_at)) - y(klMinutes(b.start_at)) - 6, 36)
                const i = lane.get(b.id) ?? 0
                return (
                  <BookingCard
                    key={b.id}
                    booking={b}
                    onOpen={onOpen}
                    compact={h < 60}
                    showRange={lanes === 1}
                    className="absolute"
                    style={{
                      top,
                      height: h,
                      left: `calc(${(i / lanes) * 100}% + 6px)`,
                      width: `calc(${100 / lanes}% - 12px)`,
                    }}
                  />
                )
              })}
            </div>
          </div>
        )
      })}
    </div>
  )
}
