import { TagPill } from "@/components/common/tag-pill"
import { BOOKING_STATUS_LABEL, CANCEL_REASON_LABEL } from "@/lib/bookings"
import type { Visit } from "@/lib/customers"
import { formatDay, formatTime } from "@/lib/format"

const STATUS_TONE = {
  pending: "neutral",
  confirmed: "accent",
  in_progress: "warn",
  done: "success",
  checked_out: "success",
  cancelled: "neutral",
} as const

/** A pet's past and upcoming bookings, newest first. */
export function VisitHistory({ visits }: { visits: Visit[] | null }) {
  return (
    <section className="rounded-xl border border-border bg-card">
      <h2 className="section-label px-5 pt-4 pb-2">Visit history</h2>
      {visits === null ? (
        <p className="px-5 pb-5 text-[14px] text-muted-foreground">Loading…</p>
      ) : visits.length === 0 ? (
        <p className="px-5 pb-5 text-[14px] text-muted-foreground">No visits yet. Bookings will appear here.</p>
      ) : (
        <ul>
          {visits.map((v) => {
            const service = v.kind === "hotel" ? `Hotel${v.room ? ` · ${v.room.code}` : ""}` : "Bath"
            const when =
              v.kind === "hotel"
                ? `${formatDay(v.start_at)} – ${formatDay(v.end_at)}`
                : `${formatDay(v.start_at)}, ${formatTime(v.start_at)}`
            const cancelled = v.status === "cancelled"
            return (
              <li key={v.id} className="flex items-start gap-3 border-t border-line-soft px-5 py-3">
                <div className="min-w-0 flex-1">
                  <p className={cancelled ? "text-[15px] font-semibold text-muted-foreground" : "text-[15px] font-semibold"}>
                    {service}
                  </p>
                  <p className="text-[13px] text-muted-foreground">
                    {when}
                    {v.staff ? ` · ${v.staff.name}` : ""}
                  </p>
                  {cancelled && v.cancel_reason ? (
                    <p className="mt-0.5 text-[13px] text-muted-foreground">
                      {CANCEL_REASON_LABEL[v.cancel_reason]}
                      {v.cancel_note ? `: ${v.cancel_note}` : ""}
                    </p>
                  ) : v.notes ? (
                    <p className="mt-0.5 text-[13px]">{v.notes}</p>
                  ) : null}
                </div>
                <TagPill tone={STATUS_TONE[v.status]}>{BOOKING_STATUS_LABEL[v.status]}</TagPill>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
