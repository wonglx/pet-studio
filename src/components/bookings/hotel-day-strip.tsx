import { LogIn, LogOut, Moon } from "lucide-react"

import type { Booking } from "@/lib/bookings"
import { formatTime } from "@/lib/format"
import { TAG_STRONG_BG } from "@/lib/tag-colors"
import { klDate } from "@/lib/time"
import { cn } from "@/lib/utils"

/** What a hotel stay means for one day: check-in, check-out, or staying. */
export function hotelEvent(b: Booking, date: string) {
  if (klDate(b.start_at) === date) return { kind: "in" as const, label: `In ${formatTime(b.start_at)}`, Icon: LogIn }
  if (klDate(b.end_at) === date) return { kind: "out" as const, label: `Out ${formatTime(b.end_at)}`, Icon: LogOut }
  return { kind: "stay" as const, label: "Staying", Icon: Moon }
}

/** Hotel stays touching this day, as tappable chips above the day grid. */
export function HotelDayStrip({ stays, date, onOpen }: { stays: Booking[]; date: string; onOpen: (b: Booking) => void }) {
  if (stays.length === 0) return null
  const order = { in: 0, out: 1, stay: 2 }
  const sorted = [...stays].sort((a, b) => order[hotelEvent(a, date).kind] - order[hotelEvent(b, date).kind])
  return (
    <section aria-label="Pet hotel today" className="flex flex-wrap items-center gap-2">
      <span className="section-label mr-1">Pet hotel</span>
      {sorted.map((b) => {
        const ev = hotelEvent(b, date)
        const cancelled = b.status === "cancelled"
        return (
          <button
            key={b.id}
            type="button"
            onClick={() => onOpen(b)}
            className={cn(
              "flex h-11 items-center gap-2 rounded-full border border-border bg-card px-3.5 text-[13px]",
              cancelled && "opacity-60"
            )}
          >
            <span className={cn("size-2.5 rounded-full", TAG_STRONG_BG[cancelled ? "grey" : (b.tag_color ?? b.pet.avatar_color)])} />
            <span className={cn("font-semibold", cancelled && "line-through")}>{b.pet.name}</span>
            <span className="text-muted-foreground">{b.room?.code}</span>
            <span className="flex items-center gap-1 text-muted-foreground">
              <ev.Icon className="size-3.5" />
              {ev.label}
            </span>
          </button>
        )
      })}
    </section>
  )
}
