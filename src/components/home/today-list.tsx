import { ChevronRight } from "lucide-react"
import { EmptyNote } from "@/components/common/empty-note"
import Link from "next/link"

import { serviceLabel } from "@/components/bookings/booking-card"
import { TagPill } from "@/components/common/tag-pill"
import { PetAvatar } from "@/components/pets/pet-avatar"
import { statusText, type Booking } from "@/lib/bookings"
import { formatTime } from "@/lib/format"
import { todayTime } from "@/lib/home"
import { klDate } from "@/lib/time"

const STATUS_TONE = {
  pending: "neutral",
  confirmed: "accent",
  in_progress: "warn",
  done: "success",
  checked_out: "success",
  cancelled: "neutral",
} as const

/** Home: today's bookings (time, avatar, pet, breed · service, status pill). */
export function TodayList({ bookings, today, onOpen }: { bookings: Booking[] | null; today: string; onOpen: (b: Booking) => void }) {
  return (
    <section className="flex flex-col rounded-xl border border-border bg-card">
      <div className="flex items-center justify-between pt-2 pr-2 pl-5">
        <h2 className="section-label">Today&apos;s bookings</h2>
        <Link href="/bookings" className="flex h-11 items-center gap-0.5 px-2 text-[14px] font-semibold text-primary">
          Open calendar <ChevronRight className="size-4" />
        </Link>
      </div>
      {bookings === null ? (
        <p className="px-5 pb-5 text-[14px] text-muted-foreground">Loading…</p>
      ) : bookings.length === 0 ? (
        <EmptyNote className="px-5 pb-5">No bookings today.</EmptyNote>
      ) : (
        <ul>
          {bookings.map((b) => {
            const hotelLabel = b.kind === "hotel" ? (klDate(b.start_at) === today ? "Check-in" : "Check-out") : null
            return (
              <li key={b.id}>
                <button type="button" onClick={() => onOpen(b)} className="flex min-h-[64px] w-full items-center gap-3 border-t border-line-soft px-5 py-2 text-left active:bg-muted">
                  <span className="w-12 shrink-0 text-[14px] font-semibold tabular-nums">{formatTime(todayTime(b, today))}</span>
                  <PetAvatar name={b.pet.name} icon="initial" color={b.tag_color ?? b.pet.avatar_color} size={40} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] font-semibold">{b.pet.name}</span>
                    <span className="block truncate text-[13px] text-muted-foreground">
                      {b.pet.breed ? `${b.pet.breed} · ` : ""}
                      {serviceLabel(b)}
                      {hotelLabel ? ` · ${hotelLabel}` : ""}
                    </span>
                    {/* Phone: status under the name, so long statuses never push the card wider */}
                    <TagPill tone={STATUS_TONE[b.status]} className="mt-1 md:hidden">
                      {statusText(b)}
                    </TagPill>
                  </span>
                  <TagPill tone={STATUS_TONE[b.status]} className="shrink-0 max-md:hidden">
                    {statusText(b)}
                  </TagPill>
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
