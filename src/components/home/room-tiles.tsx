import { ChevronRight, PawPrint } from "lucide-react"
import Link from "next/link"

import type { Booking, RoomRow } from "@/lib/bookings"
import { TAG_SOFT_BG } from "@/lib/tag-colors"
import { cn } from "@/lib/utils"

/** Home: one small tile per hotel room — pet name, or a dashed "Empty". */
export function RoomTiles({ rooms, occupants, onOpen }: { rooms: RoomRow[] | null; occupants: Map<string, Booking>; onOpen: (b: Booking) => void }) {
  return (
    <section className="flex flex-col rounded-xl border border-border bg-card">
      <div className="flex items-center justify-between pt-2 pr-2 pl-5">
        <h2 className="section-label">Hotel rooms</h2>
        <Link href="/hotel" className="flex h-11 items-center gap-0.5 px-2 text-[14px] font-semibold text-primary">
          Timeline <ChevronRight className="size-4" />
        </Link>
      </div>
      {rooms === null ? (
        <p className="px-5 pb-5 text-[14px] text-muted-foreground">Loading…</p>
      ) : (
        <div className="grid grid-cols-4 gap-2 p-3 pt-1 lg:grid-cols-2 xl:grid-cols-3">
          {rooms.map((r) => {
            const stay = occupants.get(r.id)
            return stay ? (
              <button
                key={r.id}
                type="button"
                onClick={() => onOpen(stay)}
                aria-label={`Room ${r.code}: ${stay.pet.name}`}
                className={cn("flex min-h-[64px] flex-col items-start justify-center rounded-lg px-3 py-2 text-left", TAG_SOFT_BG[stay.tag_color ?? stay.pet.avatar_color])}
              >
                <span className="text-[13px] font-bold">{r.code}</span>
                <span className="w-full truncate text-[13px]">{stay.pet.name}</span>
              </button>
            ) : (
              <Link
                key={r.id}
                href="/hotel"
                aria-label={`Room ${r.code}: empty`}
                className="flex min-h-[64px] flex-col items-start justify-center rounded-lg border border-dashed border-line-strong px-3 py-2"
              >
                <span className="text-[13px] font-bold">{r.code}</span>
                <span className="flex items-center gap-1 text-[13px] text-muted-foreground">
                  <PawPrint className="size-3.5 text-line-strong" strokeWidth={1.75} aria-hidden />
                  Empty
                </span>
              </Link>
            )
          })}
        </div>
      )}
    </section>
  )
}
