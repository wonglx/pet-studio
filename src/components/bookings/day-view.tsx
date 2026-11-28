"use client"

import { BookingCard } from "@/components/bookings/booking-card"
import type { Booking } from "@/lib/bookings"
import type { Staff } from "@/lib/staff"
import { hhmm, klMinutes, minutes } from "@/lib/time"

/** Height of one hour on the time grid. */
const HOUR_PX = 76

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
 * Day view: time axis (opening hours) and one column per staff member plus
 * "Unassigned". Bath bookings are placed by start/end time. Blue now-line on today.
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
  const start = minutes(open)
  const end = Math.max(minutes(close), start + 60)
  const hours = Array.from({ length: Math.ceil((end - start) / 60) + 1 }, (_, i) => start + i * 60).filter((m) => m <= end)
  const height = ((end - start) / 60) * HOUR_PX
  const columns: Column[] = [...staff.map((s) => ({ id: s.id, name: s.name })), { id: null, name: "Unassigned" }]
  const y = (m: number) => ((Math.min(Math.max(m, start), end) - start) / 60) * HOUR_PX

  return (
    <div className="overflow-x-auto rounded-xl border border-border bg-card">
      <div className="min-w-fit" style={{ display: "grid", gridTemplateColumns: `56px repeat(${columns.length}, minmax(200px, 1fr))` }}>
        {/* Header row */}
        <div className="sticky left-0 z-10 border-b border-border bg-card" />
        {columns.map((c) => (
          <div key={c.id ?? "none"} className="border-b border-l border-border px-3 py-2.5 text-[14px] font-semibold">
            {c.name}
          </div>
        ))}

        {/* Time axis */}
        <div className="sticky left-0 z-10 bg-card" style={{ height }}>
          {hours.map((m) => (
            <span
              key={m}
              className="absolute -translate-y-1/2 pl-3 text-[12px] text-muted-foreground tabular-nums"
              style={{ top: y(m) + 8 }}
            >
              {hhmm(m)}
            </span>
          ))}
        </div>

        {/* Staff columns */}
        {columns.map((c) => {
          const items = bookings.filter((b) => b.staff_id === c.id)
          const { lane, lanes } = layoutLanes(items)
          return (
            <div key={c.id ?? "none"} className="relative border-l border-border" style={{ height: height + 16 }}>
              {hours.map((m) => (
                <div key={m} className="absolute inset-x-0 border-t border-line-soft" style={{ top: y(m) + 8 }} />
              ))}
              {items.map((b) => {
                const top = y(klMinutes(b.start_at)) + 8
                const bottom = y(klMinutes(b.end_at)) + 8
                const h = Math.max(bottom - top - 3, 30)
                const i = lane.get(b.id) ?? 0
                return (
                  <BookingCard
                    key={b.id}
                    booking={b}
                    onOpen={onOpen}
                    compact={h < 64}
                    className="absolute"
                    style={{
                      top,
                      height: h,
                      left: `calc(${(i / lanes) * 100}% + 4px)`,
                      width: `calc(${100 / lanes}% - 8px)`,
                    }}
                  />
                )
              })}
              {nowMinutes != null && nowMinutes >= start && nowMinutes <= end ? (
                <div
                  aria-hidden
                  className="pointer-events-none absolute inset-x-0 z-20 h-0.5 bg-primary"
                  style={{ top: y(nowMinutes) + 8 }}
                />
              ) : null}
            </div>
          )
        })}
      </div>
    </div>
  )
}
