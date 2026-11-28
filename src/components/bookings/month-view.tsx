import { bookingsOnDay } from "@/components/bookings/week-view"
import type { Booking } from "@/lib/bookings"
import { addDays, mondayOf, monthStart } from "@/lib/time"
import { cn } from "@/lib/utils"

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]

/** Month view: number of baths and hotel check-ins/outs per day. Tap a day to open it. */
export function MonthView({
  bookings,
  date,
  today,
  onPickDay,
}: {
  bookings: Booking[]
  date: string
  today: string
  onPickDay: (date: string) => void
}) {
  const first = monthStart(date)
  const gridStart = mondayOf(first)
  const days = Array.from({ length: 42 }, (_, i) => addDays(gridStart, i))
  const month = first.slice(0, 7)
  return (
    <div className="rounded-xl border border-border bg-card p-2">
      <div className="grid grid-cols-7">
        {WEEKDAYS.map((w) => (
          <div key={w} className="py-2 text-center text-[12px] font-semibold text-muted-foreground uppercase">
            {w}
          </div>
        ))}
        {days.map((d) => {
          const items = bookingsOnDay(bookings, d)
          const baths = items.filter((b) => b.kind === "bath").length
          const hotel = items.length - baths
          const inMonth = d.startsWith(month)
          return (
            <button
              key={d}
              type="button"
              onClick={() => onPickDay(d)}
              className={cn(
                "flex min-h-[76px] flex-col items-start gap-1 rounded-lg p-2 text-left active:bg-muted",
                !inMonth && "opacity-40",
                d === today && "bg-today"
              )}
            >
              <span className={cn("text-[14px] font-bold", d === today && "text-primary")}>{Number(d.slice(8))}</span>
              {baths ? <span className="text-[12px] text-muted-foreground">{baths} bath{baths > 1 ? "s" : ""}</span> : null}
              {hotel ? <span className="text-[12px] text-muted-foreground">{hotel} hotel</span> : null}
            </button>
          )
        })}
      </div>
    </div>
  )
}
