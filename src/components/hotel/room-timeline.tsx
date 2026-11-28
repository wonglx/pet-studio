"use client"

import { useRef } from "react"

import type { Booking, RoomRow } from "@/lib/bookings"
import { barGeometry, nowPct, stayLabel, stayLook } from "@/lib/hotel"
import { SIZE_LABEL } from "@/lib/pets"
import { TAG_SOFT_BG, TAG_STRONG_BG, type TagColor } from "@/lib/tag-colors"
import { addDays, dayLabel } from "@/lib/time"
import { cn } from "@/lib/utils"

const DASHED_BORDER: Record<TagColor, string> = {
  pink: "border-tag-pink-strong",
  peach: "border-tag-peach-strong",
  yellow: "border-tag-yellow-strong",
  mint: "border-tag-mint-strong",
  sky: "border-tag-sky-strong",
  lavender: "border-tag-lavender-strong",
  grey: "border-tag-grey-strong",
}

/**
 * Pet Hotel timeline: one row per room, 7 day columns, stay bars from check-in
 * to check-out time, today tinted, blue now-line. Swipe left/right to change week.
 * `compact` = phone: short room codes and bars with the pet name only.
 */
export function RoomTimeline({
  rooms,
  stays,
  monday,
  today,
  now,
  compact = false,
  onOpen,
  onEmpty,
  onSwipe,
}: {
  rooms: RoomRow[]
  stays: Booking[]
  monday: string
  today: string
  now: Date
  compact?: boolean
  onOpen: (b: Booking) => void
  onEmpty: (room: RoomRow) => void
  /** -1 = previous week, +1 = next week */
  onSwipe: (direction: -1 | 1) => void
}) {
  const days = Array.from({ length: 7 }, (_, i) => addDays(monday, i))
  const todayIndex = days.indexOf(today)
  const now_ = nowPct(monday, now)
  const rowH = compact ? 48 : 68
  const swipeStart = useRef<{ x: number; y: number } | null>(null)

  return (
    <div
      className="overflow-hidden rounded-xl border border-border bg-card select-none"
      onPointerDown={(e) => (swipeStart.current = { x: e.clientX, y: e.clientY })}
      onPointerUp={(e) => {
        const s = swipeStart.current
        swipeStart.current = null
        if (!s) return
        const dx = e.clientX - s.x
        if (Math.abs(dx) > 70 && Math.abs(dx) > 2 * Math.abs(e.clientY - s.y)) onSwipe(dx < 0 ? 1 : -1)
      }}
    >
      <div className="grid" style={{ gridTemplateColumns: `${compact ? 44 : 128}px 1fr` }}>
        {/* Header: weekday + date, today = blue pill */}
        <div className="border-b border-border" />
        <div className="grid grid-cols-7 border-b border-border">
          {days.map((d, i) => {
            const { weekday, day } = dayLabel(d)
            return (
              <div key={d} className={cn("flex flex-col items-center py-2", i === todayIndex && "bg-today")}>
                <span className="text-[11px] font-semibold text-muted-foreground uppercase">{compact ? weekday.slice(0, 1) : weekday}</span>
                <span
                  className={cn(
                    "mt-0.5 flex h-7 min-w-7 items-center justify-center rounded-full px-1.5 text-[14px] font-bold",
                    i === todayIndex && "bg-primary text-primary-foreground"
                  )}
                >
                  {day}
                </span>
              </div>
            )
          })}
        </div>

        {/* Room labels */}
        <div>
          {rooms.map((r) => (
            <div key={r.id} className="flex flex-col justify-center border-b border-line-soft px-3 last:border-b-0" style={{ height: rowH }}>
              <span className="text-[15px] font-bold">{r.code}</span>
              {!compact ? <span className="truncate text-[12px] text-muted-foreground">{r.room_type.label}</span> : null}
            </div>
          ))}
        </div>

        {/* Day columns + bars */}
        <div className="relative">
          <div className="pointer-events-none absolute inset-0 grid grid-cols-7">
            {days.map((d, i) => (
              <div key={d} className={cn("border-l border-line-soft first:border-l-0", i === todayIndex && "bg-today")} />
            ))}
          </div>

          {rooms.map((r) => {
            const mine = stays
              .filter((s) => s.room_id === r.id)
              .map((s) => ({ s, g: barGeometry(s, monday) }))
              .filter((x) => x.g)
            return (
              <div key={r.id} className="relative border-b border-line-soft last:border-b-0" style={{ height: rowH }}>
                {mine.length === 0 ? (
                  <button
                    type="button"
                    onClick={() => onEmpty(r)}
                    className="absolute inset-1 flex items-center rounded-lg px-3 text-left text-[13px] text-muted-foreground active:bg-muted"
                  >
                    {compact ? "Empty" : `Empty · tap to check a pet in`}
                    <span className="sr-only"> (room {r.code}, {SIZE_LABEL[r.room_type.code]})</span>
                  </button>
                ) : (
                  mine.map(({ s, g }) => {
                    const look = stayLook(s, now)
                    const color: TagColor = look === "done" || look === "cancelled" ? "grey" : (s.tag_color ?? s.pet.avatar_color)
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => onOpen(s)}
                        aria-label={`${s.pet.name}, room ${r.code}, ${stayLabel(s)}`}
                        className={cn(
                          "absolute flex flex-col justify-center overflow-hidden border text-left",
                          compact ? "top-1.5 bottom-1.5 px-1.5" : "top-2 bottom-2 px-2.5",
                          g!.cutStart ? "rounded-l-none" : "rounded-l-lg",
                          g!.cutEnd ? "rounded-r-none" : "rounded-r-lg",
                          look === "future"
                            ? cn("border-dashed bg-card border-[1.5px]", DASHED_BORDER[color])
                            : cn("border-transparent", TAG_SOFT_BG[color]),
                          look === "cancelled" && "opacity-60"
                        )}
                        style={{ left: `calc(${g!.leftPct}% + 1px)`, width: `calc(${g!.widthPct}% - 2px)` }}
                      >
                        <span className="flex min-w-0 items-center gap-1.5">
                          {!compact ? <span className={cn("size-2 shrink-0 rounded-full", TAG_STRONG_BG[color])} /> : null}
                          <span
                            className={cn(
                              "truncate font-bold",
                              compact ? "text-[12px]" : "text-[14px]",
                              look === "done" && "text-muted-foreground",
                              look === "cancelled" && "line-through"
                            )}
                          >
                            {s.pet.name}
                          </span>
                        </span>
                        {!compact ? <span className="truncate text-[12px] text-muted-foreground">{stayLabel(s)}</span> : null}
                      </button>
                    )
                  })
                )}
              </div>
            )
          })}

          {now_ != null ? (
            <div
              aria-hidden
              data-testid="now-line"
              className="pointer-events-none absolute top-0 bottom-0 z-10 w-0.5 -translate-x-1/2 bg-primary"
              style={{ left: `${now_}%` }}
            />
          ) : null}
        </div>
      </div>
    </div>
  )
}

/** Legend under the timeline. */
export function TimelineLegend() {
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[13px] text-muted-foreground">
      <span className="flex items-center gap-2">
        <span className="h-3.5 w-6 rounded bg-tag-sky" /> Staying
      </span>
      <span className="flex items-center gap-2">
        <span className="h-3.5 w-6 rounded border-[1.5px] border-dashed border-tag-sky-strong bg-card" /> Booked (not arrived)
      </span>
      <span className="flex items-center gap-2">
        <span className="h-3.5 w-6 rounded bg-tag-grey" /> Checked out
      </span>
      <span className="flex items-center gap-2">
        <span className="h-3.5 w-0.5 bg-primary" /> Now
      </span>
    </div>
  )
}
