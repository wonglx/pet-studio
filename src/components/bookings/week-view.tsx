import { BookingCard } from "@/components/bookings/booking-card"
import { hotelEvent } from "@/components/bookings/hotel-day-strip"
import type { Booking } from "@/lib/bookings"
import { addDays, dayLabel, klDate, mondayOf } from "@/lib/time"
import { cn } from "@/lib/utils"

/** Bookings that matter on a date: baths that day, hotel check-ins and check-outs. */
export function bookingsOnDay(bookings: Booking[], date: string) {
  return bookings.filter((b) =>
    b.kind === "bath" ? klDate(b.start_at) === date : hotelEvent(b, date).kind !== "stay" && klDate(b.start_at) <= date && klDate(b.end_at) >= date
  )
}

/** Week view: 7 columns, each a list of that day's bookings. Tap a day title for the Day view. */
export function WeekView({
  bookings,
  date,
  today,
  onOpen,
  onPickDay,
}: {
  bookings: Booking[]
  date: string
  today: string
  onOpen: (b: Booking) => void
  onPickDay: (date: string) => void
}) {
  const monday = mondayOf(date)
  const days = Array.from({ length: 7 }, (_, i) => addDays(monday, i))
  return (
    <div className="overflow-x-auto rounded-xl border border-border bg-card">
      <div className="grid min-w-[840px] grid-cols-7">
        {days.map((d) => {
          const { weekday, day } = dayLabel(d)
          const items = bookingsOnDay(bookings, d)
          return (
            <div key={d} className={cn("min-h-[420px] border-l border-border first:border-l-0", d === today && "bg-today")}>
              <button
                type="button"
                onClick={() => onPickDay(d)}
                className="flex h-12 w-full items-center gap-1.5 border-b border-border px-3 text-left"
              >
                <span className="text-[12px] font-semibold text-muted-foreground uppercase">{weekday}</span>
                <span className={cn("text-[15px] font-bold", d === today && "text-primary")}>{day}</span>
              </button>
              <div className="flex flex-col gap-1.5 p-1.5">
                {items.map((b) => (
                  <BookingCard key={b.id} booking={b} onOpen={onOpen} compact showTime={b.kind === "bath"} />
                ))}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
