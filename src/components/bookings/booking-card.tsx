import { type Booking, statusText } from "@/lib/bookings"
import { formatTime } from "@/lib/format"
import { TAG_SOFT_BG, TAG_STRONG_BORDER, type TagColor } from "@/lib/tag-colors"
import { cn } from "@/lib/utils"

/** Short service label: "Bath", "Hotel · A1" */
export function serviceLabel(b: Pick<Booking, "kind" | "room">) {
  return b.kind === "hotel" ? `Hotel${b.room ? ` · ${b.room.code}` : ""}` : "Bath"
}

/**
 * A booking on the calendar (lash-app style): rounded block with a soft fill and a
 * 5px left border in its colour tag; pet name (+ time range on the day view),
 * breed · service, and status. Cancelled bookings are grey.
 */
export function BookingCard({
  booking,
  onOpen,
  compact = false,
  showTime = false,
  showStaff = false,
  showRange = false,
  className,
  style,
}: {
  booking: Booking
  onOpen: (b: Booking) => void
  /** Smaller text for short time slots and the week view */
  compact?: boolean
  showTime?: boolean
  showStaff?: boolean
  /** Day view: show "10:00–11:00" at the top right */
  showRange?: boolean
  className?: string
  style?: React.CSSProperties
}) {
  const cancelled = booking.status === "cancelled"
  const color: TagColor = cancelled ? "grey" : (booking.tag_color ?? booking.pet.avatar_color ?? "sky")
  const breed = booking.pet.breed ? `${booking.pet.breed} · ` : ""
  return (
    <button
      type="button"
      onClick={() => onOpen(booking)}
      style={style}
      className={cn(
        "flex w-full flex-col overflow-hidden rounded-[14px] border-l-[5px] text-left text-foreground",
        compact ? "gap-0 px-2.5 py-1" : "gap-px px-3 py-[7px]",
        TAG_SOFT_BG[color],
        TAG_STRONG_BORDER[color],
        cancelled && "opacity-70",
        className
      )}
    >
      <span className={cn("flex items-baseline gap-2", compact ? "text-[13px]" : "text-[14px]")}>
        {showTime ? <span className="font-semibold tabular-nums">{formatTime(booking.start_at)}</span> : null}
        <span className={cn("truncate font-bold", cancelled && "line-through")}>{booking.pet.name}</span>
        {booking.pet.allergies ? (
          <span className="shrink-0 rounded-full bg-danger-soft px-1.5 text-[11px] font-semibold text-danger">Allergy</span>
        ) : null}
        {showRange ? (
          <span className="ml-auto shrink-0 text-[11px] font-normal text-muted-foreground tabular-nums">
            {formatTime(booking.start_at)}–{formatTime(booking.end_at)}
          </span>
        ) : null}
      </span>
      <span className="truncate text-[12px]">
        {breed}
        {serviceLabel(booking)}
        {showStaff ? ` · ${booking.staff?.name ?? "Unassigned"}` : ""}
      </span>
      {!compact ? <span className="truncate text-[11px] text-muted-foreground">{statusText(booking)}</span> : null}
    </button>
  )
}
