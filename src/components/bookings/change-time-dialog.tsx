"use client"

import Link from "next/link"
import { useEffect, useMemo, useState } from "react"

import { FormError } from "@/components/common/field"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { WhatsAppSendButton } from "@/components/whatsapp/send-button"
import { useMessageSetup } from "@/components/whatsapp/use-message-setup"
import {
  ACTIVE_STATUSES,
  MOVE_REASON_LABEL,
  bookingErrorMessage,
  changeBookingTime,
  getBookingSetup,
  listBookings,
  listRoomStays,
  type Booking,
  type BookingSetup,
  type MoveReason,
} from "@/lib/bookings"
import { formatDay, formatMoney, formatTime } from "@/lib/format"
import { addDays, daysBetween, hotelNights, klDate, klTime, minutes, hhmm, toIso } from "@/lib/time"
import { bookingValues, fillTemplate } from "@/lib/whatsapp"
import { cn } from "@/lib/utils"

const LATE_STEPS = [15, 30, 60] as const

/**
 * "Change time": for a customer who is late (move the bath, keeps its length)
 * or a hotel stay that ends earlier / later. Works after the booking started.
 */
export function ChangeTimeDialog({
  booking,
  open,
  onOpenChange,
  onSaved,
}: {
  booking: Booking
  open: boolean
  onOpenChange: (open: boolean) => void
  onSaved: () => void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        {open ? <ChangeTimeForm key={booking.id} booking={booking} onSaved={onSaved} onClose={() => onOpenChange(false)} /> : null}
      </DialogContent>
    </Dialog>
  )
}

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={on}
      onClick={onClick}
      className={cn(
        "h-11 rounded-full border px-4 text-[14px] font-semibold transition-colors",
        on ? "border-transparent bg-accent text-accent-foreground" : "border-border bg-card"
      )}
    >
      {children}
    </button>
  )
}

function ChangeTimeForm({ booking: b, onSaved, onClose }: { booking: Booking; onSaved: () => void; onClose: () => void }) {
  const hotel = b.kind === "hotel"
  const paid = Boolean(b.invoices?.length)
  // Once the pet has arrived (checked in, or paid / checked out) only the check-out can change
  const checkedIn = hotel && (b.status === "in_progress" || b.status === "checked_out" || paid)
  const length = minutes(klTime(b.end_at)) - minutes(klTime(b.start_at))

  // Bath: new date + start time
  const [step, setStep] = useState<number | "pick">(hotel ? "pick" : 30)
  const [date, setDate] = useState(klDate(b.start_at))
  const [time, setTime] = useState(hhmm(minutes(klTime(b.start_at)) + 30))
  // Hotel: dates (check-in fixed once checked in)
  const [inDate, setInDate] = useState(klDate(b.start_at))
  const [outDate, setOutDate] = useState(klDate(b.end_at))
  const [inTime, setInTime] = useState(klTime(b.start_at))
  const [outTime, setOutTime] = useState(klTime(b.end_at))

  const [reason, setReason] = useState<MoveReason>(hotel ? "customer_asked" : "customer_late")
  const [notify, setNotify] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [saved, setSaved] = useState<Booking | null>(null)
  const messages = useMessageSetup()

  const [setup, setSetup] = useState<BookingSetup | null>(null)
  const [others, setOthers] = useState<Booking[]>([])
  const [nextStayStart, setNextStayStart] = useState<string | null>(null)

  useEffect(() => {
    getBookingSetup().then(setSetup).catch(() => {})
    if (hotel && b.room_id) {
      listRoomStays(b.start_at, toIso(addDays(klDate(b.end_at), 60), "00:00"))
        .then((rows) => {
          const next = rows
            .filter((r) => r.room_id === b.room_id && r.id !== b.id && r.start_at >= b.start_at)
            .sort((x, y) => x.start_at.localeCompare(y.start_at))[0]
          setNextStayStart(next?.start_at ?? null)
        })
        .catch(() => {})
    }
  }, [b, hotel])

  // Bath: the staff member's other bookings that day, to warn about overlaps
  useEffect(() => {
    if (hotel) return
    listBookings(toIso(date, "00:00"), toIso(addDays(date, 1), "00:00"))
      .then(setOthers)
      .catch(() => {})
  }, [date, hotel])

  // Bath: the new start and end
  const startMin = step === "pick" ? minutes(time) : minutes(klTime(b.start_at)) + step
  const bathDate = step === "pick" ? date : klDate(b.start_at)
  const bathStart = toIso(bathDate, hhmm(startMin))
  const bathEnd = toIso(bathDate, hhmm(startMin + length))
  const clash = useMemo(() => {
    if (hotel || !b.staff_id) return null
    return (
      others.find(
        (o) =>
          o.id !== b.id &&
          o.kind === "bath" &&
          o.staff_id === b.staff_id &&
          ACTIVE_STATUSES.includes(o.status) &&
          o.start_at < bathEnd &&
          o.end_at > bathStart
      ) ?? null
    )
  }, [others, b, hotel, bathStart, bathEnd])

  // Hotel: nights and price
  const checkOutStd = setup?.hotelTimes.check_out ?? "12:00"
  const { nights, late } = hotelNights(inDate, outDate, outTime, checkOutStd)
  const perNight = Number(setup?.rooms.find((r) => r.id === b.room_id)?.room_type.price_per_night ?? 0)
  const hotelStart = toIso(inDate, inTime)
  const hotelEnd = toIso(outDate, outTime)
  const roomTaken = Boolean(hotel && nextStayStart && hotelEnd > nextStayStart)
  const endBeforeStart = hotel && hotelEnd <= hotelStart
  // Paid stays: what changes for the money
  const paidNights = paid ? (b.paid_nights ?? b.nights ?? 1) : 0
  const extraNights = paid ? nights - paidNights : 0

  const newStart = hotel ? hotelStart : bathStart
  const newEnd = hotel ? hotelEnd : bathEnd
  const unchanged = newStart === b.start_at && newEnd === b.end_at

  async function save() {
    if (unchanged) {
      setError("Choose a new time first.")
      return
    }
    if (endBeforeStart) {
      setError("The check-out must be after the check-in.")
      return
    }
    if (roomTaken) {
      setError("The room is booked by another pet then. Choose an earlier check-out.")
      return
    }
    setBusy(true)
    setError(null)
    try {
      await changeBookingTime(b.id, newStart, newEnd, hotel ? nights : null, reason)
      if (notify)
        setSaved({
          ...b,
          start_at: newStart,
          end_at: newEnd,
          nights: hotel ? nights : b.nights,
          base_price: hotel && perNight > 0 ? perNight * nights : b.base_price,
        })
      else onSaved()
    } catch (err) {
      setError(bookingErrorMessage(err as { code?: string; message?: string }))
      setBusy(false)
    }
  }

  if (saved) {
    return (
      <div className="flex flex-col gap-4">
        <DialogHeader>
          <DialogTitle>New time saved</DialogTitle>
          <DialogDescription className="text-[14px]">Tell {b.customer.name} on WhatsApp: the message is ready, just press Send.</DialogDescription>
        </DialogHeader>
        {messages ? (
          <WhatsAppSendButton
            variant="default"
            phone={b.customer.phone_e164}
            text={fillTemplate(messages.templates.moved, bookingValues(saved, messages.shop))}
            onSent={() => setTimeout(onSaved, 300)}
          >
            Send message on WhatsApp
          </WhatsAppSendButton>
        ) : null}
        {extraNights > 0 ? (
          <Button asChild variant="secondary">
            <Link href={`/checkout?booking=${b.id}`}>
              Pay {extraNights} extra night{extraNights > 1 ? "s" : ""} now
            </Link>
          </Button>
        ) : null}
        <Button variant="secondary" onClick={onSaved}>
          Done
        </Button>
      </div>
    )
  }

  const oldText = hotel
    ? `${formatDay(b.start_at)} – ${formatDay(b.end_at)}, ${formatTime(b.end_at)} · ${b.nights ?? 1} night${(b.nights ?? 1) > 1 ? "s" : ""}`
    : `${formatTime(b.start_at)}–${formatTime(b.end_at)}`
  const newText = hotel
    ? `${formatDay(hotelStart)} – ${formatDay(hotelEnd)}, ${formatTime(hotelEnd)} · ${nights} night${nights > 1 ? "s" : ""}`
    : `${step === "pick" && bathDate !== klDate(b.start_at) ? `${formatDay(bathStart)}, ` : ""}${formatTime(bathStart)}–${formatTime(bathEnd)}`

  return (
    <div className="flex flex-col gap-4">
      <DialogHeader>
        <DialogTitle>{hotel ? `Change ${b.pet.name}'s stay` : "Customer late? Move the bath"}</DialogTitle>
        <DialogDescription className="text-[14px]">
          {hotel
            ? checkedIn
              ? `Room ${b.room?.code ?? ""} · checked in ${formatDay(b.start_at)} ${formatTime(b.start_at)}. Change the check-out date or time.`
              : `Room ${b.room?.code ?? ""}. Change the check-in or check-out date and time.`
            : `Same length (${length} min), same staff${b.staff ? ` (${b.staff.name})` : ""}.`}
        </DialogDescription>
      </DialogHeader>

      {hotel ? (
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              className="rounded-full"
              disabled={daysBetween(inDate, outDate) <= 1}
              onClick={() => setOutDate(addDays(outDate, -1))}
            >
              − 1 night (leave early)
            </Button>
            <Button type="button" variant="outline" className="rounded-full" onClick={() => setOutDate(addDays(outDate, 1))}>
              + 1 night (stay longer)
            </Button>
          </div>
          {checkedIn ? null : (
            <div className="grid grid-cols-[1fr_auto] gap-3">
              <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
                Check-in date
                <Input type="date" value={inDate} max={outDate} onChange={(e) => e.target.value && setInDate(e.target.value)} />
              </label>
              <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
                Time
                <Input type="time" step={1800} value={inTime} className="w-[128px]" onChange={(e) => e.target.value && setInTime(e.target.value)} />
              </label>
            </div>
          )}
          <div className="grid grid-cols-[1fr_auto] gap-3">
            <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
              Check-out date
              <Input type="date" value={outDate} min={inDate} onChange={(e) => e.target.value && setOutDate(e.target.value)} />
            </label>
            <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
              Time
              <Input type="time" step={1800} value={outTime} className="w-[128px]" onChange={(e) => e.target.value && setOutTime(e.target.value)} />
            </label>
          </div>
          {late ? (
            <p className="text-[13px] text-muted-foreground">Check-out after {checkOutStd} counts as one more night.</p>
          ) : null}
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <div role="radiogroup" aria-label="How late" className="flex flex-wrap gap-2">
            {LATE_STEPS.map((m) => (
              <Chip key={m} on={step === m} onClick={() => setStep(m)}>
                {m === 60 ? "+1 hour" : `+${m} min`}
              </Chip>
            ))}
            <Chip on={step === "pick"} onClick={() => setStep("pick")}>
              Other time…
            </Chip>
          </div>
          {step === "pick" ? (
            <div className="grid grid-cols-2 gap-3">
              <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
                Date
                <Input type="date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} />
              </label>
              <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
                Start
                <Input type="time" step={900} value={time} onChange={(e) => e.target.value && setTime(e.target.value)} />
              </label>
            </div>
          ) : null}
        </div>
      )}

      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className="text-[15px] text-muted-foreground line-through">{oldText}</span>
        <span className="text-[24px] font-bold tracking-tight tabular-nums">{newText}</span>
      </div>
      {hotel && perNight > 0 ? (
        <p className="-mt-2 text-[14px]">
          Room price <span className="text-muted-foreground line-through">{formatMoney(b.base_price)}</span>{" "}
          <span className="font-bold">{formatMoney(perNight * nights)}</span>
        </p>
      ) : null}

      {hotel && paid && extraNights > 0 ? (
        <p className="rounded-xl bg-warn-soft px-3.5 py-2.5 text-[13px] text-warn">
          {paidNights} night{paidNights > 1 ? "s" : ""} already paid. The {extraNights} extra night{extraNights > 1 ? "s" : ""} (
          {formatMoney(perNight * extraNights)}) are paid at Checkout on a new receipt.
          {b.status === "checked_out" ? " The stay goes back to Checked in." : ""}
        </p>
      ) : null}
      {hotel && paid && extraNights < 0 ? (
        <p className="rounded-xl bg-accent px-3.5 py-2.5 text-[13px] text-accent-foreground">
          {paidNights} nights were already paid. To give money back, open the receipt and press <b>Refund</b>.
        </p>
      ) : null}
      {endBeforeStart ? (
        <p className="rounded-xl bg-danger-soft px-3.5 py-2.5 text-[13px] text-danger">The check-out must be after the check-in.</p>
      ) : null}
      {roomTaken && nextStayStart ? (
        <p className="rounded-xl bg-danger-soft px-3.5 py-2.5 text-[13px] text-danger">
          Room {b.room?.code} is booked from {formatDay(nextStayStart)}, so the stay can&apos;t go past that.
        </p>
      ) : null}
      {clash ? (
        <p className="rounded-xl bg-warn-soft px-3.5 py-2.5 text-[13px] text-warn">
          {b.staff?.name ?? "This staff member"} has {clash.pet.name} at {formatTime(clash.start_at)}. You can still save; they will overlap.
        </p>
      ) : null}
      {!hotel && b.status === "in_progress" ? (
        <p className="rounded-xl bg-accent px-3.5 py-2.5 text-[13px] text-accent-foreground">
          The bath was already started, so it goes back to <b>Confirmed</b>. Press Start bath again when the pet arrives.
        </p>
      ) : null}

      <div className="flex flex-col gap-2">
        <p className="text-[13px] font-semibold">Reason</p>
        <div role="radiogroup" aria-label="Reason" className="flex flex-wrap gap-2">
          {(Object.keys(MOVE_REASON_LABEL) as MoveReason[]).map((r) => (
            <Chip key={r} on={reason === r} onClick={() => setReason(r)}>
              {MOVE_REASON_LABEL[r]}
            </Chip>
          ))}
        </div>
      </div>

      <label className="flex min-h-11 items-center justify-between gap-3">
        <span className="text-[14px] font-semibold">Tell the owner on WhatsApp</span>
        <Switch checked={notify} onCheckedChange={setNotify} />
      </label>

      <FormError message={error} />

      <DialogFooter>
        <Button type="button" variant="secondary" onClick={onClose}>
          Back
        </Button>
        <Button type="button" onClick={save} disabled={busy || roomTaken || endBeforeStart}>
          {busy ? "Saving…" : "Save new time"}
        </Button>
      </DialogFooter>
    </div>
  )
}

