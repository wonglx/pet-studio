"use client"

import { useRef } from "react"

import { PetAvatar } from "@/components/pets/pet-avatar"
import type { Booking, RoomRow } from "@/lib/bookings"
import { barGeometry, nowPct, stayLabel, stayLook } from "@/lib/hotel"
import { SIZE_LABEL } from "@/lib/pets"
import { TAG_SOFT_BG, type TagColor } from "@/lib/tag-colors"
import { addDays, dayLabel } from "@/lib/time"
import { cn } from "@/lib/utils"

/** Solid left border in the tag's strong colour (stay blocks, like booking blocks). */
const TAG_STRONG_BORDER_L: Record<TagColor, string> = {
  pink: "border-l-tag-pink-strong",
  peach: "border-l-tag-peach-strong",
  yellow: "border-l-tag-yellow-strong",
  mint: "border-l-tag-mint-strong",
  sky: "border-l-tag-sky-strong",
  lavender: "border-l-tag-lavender-strong",
  grey: "border-l-tag-grey-strong",
}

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
 * Pet Hotel timeline (lash-app calendar style): one card, day name pills across the
 * top (today filled with the accent), one row per room with dashed lines, rounded stay
 * blocks with a 5px left border in the colour tag (pet avatar + name), today outlined,
 * a thin soft-orange now line under the bars. Empty days are blank; tap one to book it.
 * Swipe left/right to change week.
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
  /** Tap an empty day in a room: start a booking for that room from that day */
  onEmpty: (room: RoomRow, date: string) => void
  /** -1 = previous week, +1 = next week */
  onSwipe: (direction: -1 | 1) => void
}) {
  const days = Array.from({ length: 7 }, (_, i) => addDays(monday, i))
  const todayIndex = days.indexOf(today)
  const now_ = nowPct(monday, now)
  const rowH = compact ? 54 : 72
  const swipeStart = useRef<{ x: number; y: number } | null>(null)

  return (
    <div
      className="overflow-hidden rounded-2xl border border-border bg-card p-2 select-none md:p-3"
      onPointerDown={(e) => (swipeStart.current = { x: e.clientX, y: e.clientY })}
      onPointerUp={(e) => {
        const s = swipeStart.current
        swipeStart.current = null
        if (!s) return
        const dx = e.clientX - s.x
        if (Math.abs(dx) > 70 && Math.abs(dx) > 2 * Math.abs(e.clientY - s.y)) onSwipe(dx < 0 ? 1 : -1)
      }}
    >
      <div className="grid" style={{ gridTemplateColumns: `${compact ? 44 : 112}px 1fr` }}>
        {/* Header: day pills like the lash app's staff columns; today = accent pill */}
        <div />
        <div className="grid grid-cols-7 gap-1 pb-2 md:gap-1.5">
          {days.map((d, i) => {
            const { weekday, day } = dayLabel(d)
            const isToday = i === todayIndex
            return (
              <div
                key={d}
                className={cn(
                  "flex h-[34px] items-center justify-center gap-1 rounded-[10px] text-[13px] font-bold md:text-[14px]",
                  isToday ? "bg-primary text-primary-foreground" : "bg-background"
                )}
              >
                {compact ? (
                  day
                ) : (
                  <>
                    <span className={cn("font-medium", !isToday && "text-muted-foreground")}>{weekday}</span>
                    {day}
                  </>
                )}
              </div>
            )
          })}
        </div>

        {/* Room labels */}
        <div>
          {rooms.map((r) => (
            <div key={r.id} className="flex flex-col justify-center border-t border-dashed border-border px-2 md:px-3" style={{ height: rowH }}>
              <span className="text-[15px] leading-5 font-bold">{r.code}</span>
              <span className={cn("truncate text-muted-foreground", compact ? "text-[10px] leading-3" : "text-[12px]")}>{r.room_type.label}</span>
            </div>
          ))}
        </div>

        {/* Day columns + bars */}
        <div className="relative">
          <div className="pointer-events-none absolute inset-0 grid grid-cols-7">
            {days.map((d, i) => (
              <div key={d} className={cn("border-l border-dashed border-line-soft first:border-l-0", i === todayIndex && "rounded-[10px] ring-1 ring-line-strong ring-inset")} />
            ))}
          </div>

          {/* Now line sits under the bars so it never hides a pet name. */}
          {now_ != null ? (
            <div
              aria-hidden
              data-testid="now-line"
              className="pointer-events-none absolute top-0 bottom-0 w-[1.5px] -translate-x-1/2 bg-highlight/50"
              style={{ left: `${now_}%` }}
            />
          ) : null}

          {rooms.map((r) => {
            const mine = stays
              .filter((s) => s.room_id === r.id)
              .map((s) => ({ s, g: barGeometry(s, monday) }))
              .filter((x) => x.g)
            return (
              <div key={r.id} className="relative border-t border-dashed border-border" style={{ height: rowH }}>
                {/* Empty days: blank, tap one to check a pet in from that day */}
                <div className="absolute inset-0 grid grid-cols-7">
                  {days.map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => onEmpty(r, d < today ? today : d)}
                      className="keep-bg group m-1 flex items-center justify-center rounded-[10px] text-line-strong transition-colors hover:bg-accent active:bg-accent"
                    >
                      <span className="text-[18px] leading-none opacity-0 group-hover:opacity-100 group-active:opacity-100">+</span>
                      <span className="sr-only">
                        Check a pet in to room {r.code} ({SIZE_LABEL[r.room_type.code]}) on {d}
                      </span>
                    </button>
                  ))}
                </div>
                {mine.map(({ s, g }) => {
                    const look = stayLook(s, now)
                    const color: TagColor = look === "done" || look === "cancelled" ? "grey" : (s.tag_color ?? s.pet.avatar_color)
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => onOpen(s)}
                        aria-label={`${s.pet.name}, room ${r.code}, ${stayLabel(s)}`}
                        className={cn(
                          "@container absolute flex flex-col justify-center gap-px overflow-hidden border text-left",
                          compact ? "top-1.5 bottom-1.5 px-1" : "top-2 bottom-2 px-2.5",
                          g!.cutStart ? "rounded-l-none" : "rounded-l-[14px] border-l-[5px]",
                          g!.cutEnd ? "rounded-r-none" : "rounded-r-[14px]",
                          look === "future"
                            ? cn("border-dashed bg-card", DASHED_BORDER[color])
                            : cn("border-transparent", TAG_SOFT_BG[color], !g!.cutStart && TAG_STRONG_BORDER_L[color]),
                          look === "cancelled" && "opacity-60"
                        )}
                        style={{ left: `calc(${g!.leftPct}% + 1px)`, width: `calc(${g!.widthPct}% - 2px)` }}
                      >
                        <span className="flex min-w-0 items-center gap-1.5">
                          <PetAvatar
                            name={s.pet.name}
                            icon={s.pet.avatar_icon}
                            color={s.pet.avatar_color}
                            size={compact ? 22 : 26}
                            className={cn("bg-card @max-[68px]:hidden", look === "done" && "opacity-60")}
                          />
                          {/* Very short bars: just the first letter */}
                          <span className="hidden text-[12px] font-bold @max-[34px]:inline">{Array.from(s.pet.name)[0]}</span>
                          <span
                            className={cn(
                              "truncate font-bold @max-[34px]:hidden",
                              compact ? "text-[12px]" : "text-[14px]",
                              look === "done" && "text-muted-foreground",
                              look === "cancelled" && "line-through"
                            )}
                          >
                            {s.pet.name}
                          </span>
                        </span>
                        {!compact ? <span className="truncate text-[12px] text-muted-foreground @max-[120px]:hidden">{stayLabel(s)}</span> : null}
                      </button>
                    )
                  })}
              </div>
            )
          })}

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
        <span className="h-3.5 w-6 rounded border-l-[3px] border-tag-sky-strong bg-tag-sky" /> Staying
      </span>
      <span className="flex items-center gap-2">
        <span className="h-3.5 w-6 rounded border border-dashed border-tag-sky-strong bg-card" /> Booked (not arrived)
      </span>
      <span className="flex items-center gap-2">
        <span className="h-3.5 w-6 rounded border-l-[3px] border-tag-grey-strong bg-tag-grey" /> Checked out
      </span>
      <span className="flex items-center gap-2">
        <span className="h-3.5 w-[1.5px] bg-highlight/60" /> Now
      </span>
      <span>Tap an empty day to check a pet in</span>
    </div>
  )
}
