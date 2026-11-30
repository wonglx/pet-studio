"use client"

import { useState } from "react"

import { FormError } from "@/components/common/field"
import { serviceLabel } from "@/components/bookings/booking-card"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Switch } from "@/components/ui/switch"
import { WhatsAppSendButton } from "@/components/whatsapp/send-button"
import { useMessageSetup } from "@/components/whatsapp/use-message-setup"
import { Textarea } from "@/components/ui/textarea"
import {
  CANCEL_REASON_LABEL,
  bookingErrorMessage,
  cancelBooking,
  type Booking,
  type CancelReason,
} from "@/lib/bookings"
import { formatDay, formatTime } from "@/lib/format"
import { bookingValues, fillTemplate } from "@/lib/whatsapp"
import { cn } from "@/lib/utils"

/** "Cancel this booking?" — reason chips, note, WhatsApp toggle, Keep / Cancel. */
export function CancelBookingDialog({
  booking,
  open,
  onOpenChange,
  onCancelled,
}: {
  booking: Booking
  open: boolean
  onOpenChange: (open: boolean) => void
  onCancelled: () => void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        {open ? <CancelForm key={booking.id} booking={booking} onCancelled={onCancelled} onKeep={() => onOpenChange(false)} /> : null}
      </DialogContent>
    </Dialog>
  )
}

function CancelForm({ booking, onCancelled, onKeep }: { booking: Booking; onCancelled: () => void; onKeep: () => void }) {
  const [reason, setReason] = useState<CancelReason | null>(null)
  const [note, setNote] = useState("")
  const [notify, setNotify] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [cancelled, setCancelled] = useState(false)
  const messages = useMessageSetup()

  async function confirm() {
    if (!reason) {
      setError("Choose a reason.")
      return
    }
    setBusy(true)
    setError(null)
    try {
      // Messages are sent by hand now: nothing is queued for automatic sending
      await cancelBooking(booking.id, reason, note, false)
      if (notify) setCancelled(true)
      else onCancelled()
    } catch (err) {
      setError(bookingErrorMessage(err as { code?: string; message?: string }))
      setBusy(false)
    }
  }

  const when =
    booking.kind === "hotel"
      ? `${formatDay(booking.start_at)} – ${formatDay(booking.end_at)}`
      : `${formatDay(booking.start_at)}, ${formatTime(booking.start_at)}`

  if (cancelled) {
    return (
      <div className="flex flex-col gap-4">
        <DialogHeader>
          <DialogTitle>Booking cancelled</DialogTitle>
          <DialogDescription className="text-[14px]">Tell {booking.customer.name} on WhatsApp: the message is ready, just press Send.</DialogDescription>
        </DialogHeader>
        {messages ? (
          <WhatsAppSendButton
            variant="default"
            phone={booking.customer.phone_e164}
            text={fillTemplate(messages.templates.cancelled, bookingValues(booking, messages.shop))}
            onSent={() => setTimeout(onCancelled, 300)}
          >
            Send message on WhatsApp
          </WhatsAppSendButton>
        ) : null}
        <Button variant="secondary" onClick={onCancelled}>
          Done
        </Button>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-4">
      <DialogHeader>
        <DialogTitle>Cancel this booking?</DialogTitle>
        <DialogDescription className="text-[14px]">
          <span className="font-semibold text-foreground">{booking.pet.name}</span> · {serviceLabel(booking)} · {when}
        </DialogDescription>
      </DialogHeader>

      {booking.status === "in_progress" || booking.status === "done" ? (
        <p className="rounded-xl bg-warn-soft px-3.5 py-2.5 text-[13px] text-warn">
          {booking.kind === "hotel"
            ? `${booking.pet.name} is already checked in. If ${booking.pet.name} is leaving early, use Change time to move the check-out, then Checkout for the nights stayed.`
            : booking.status === "done"
              ? "This bath is marked done but not paid. Cancelling means no charge."
              : `This bath has already started. Cancelling frees ${booking.staff?.name ?? "the"}${booking.staff ? "'s" : ""} time from now.`}
        </p>
      ) : null}

      <div className="flex flex-col gap-2">
        <p className="text-[13px] font-semibold">Reason</p>
        <div role="radiogroup" aria-label="Reason" className="flex flex-wrap gap-2">
          {(Object.keys(CANCEL_REASON_LABEL) as CancelReason[]).map((r) => (
            <button
              key={r}
              type="button"
              role="radio"
              aria-checked={reason === r}
              onClick={() => setReason(r)}
              className={cn(
                "h-11 rounded-full border px-4 text-[14px] font-semibold transition-colors",
                reason === r ? "border-transparent bg-accent text-accent-foreground" : "border-border bg-card"
              )}
            >
              {CANCEL_REASON_LABEL[r]}
            </button>
          ))}
        </div>
      </div>

      <Textarea aria-label="Note (optional)" placeholder="Note (optional)" value={note} onChange={(e) => setNote(e.target.value)} className="min-h-14" />

      <label className="flex min-h-11 items-center justify-between gap-3">
        <span className="text-[14px] font-semibold">Tell the owner on WhatsApp</span>
        <Switch checked={notify} onCheckedChange={setNotify} />
      </label>
      <p className="-mt-2 text-[13px] text-muted-foreground">
        The time slot or room becomes free straight away. The booking stays in the pet&apos;s history.
        {notify ? " Next, WhatsApp opens with the message ready to send." : ""}
      </p>

      <FormError message={error} />

      <DialogFooter>
        <Button type="button" variant="secondary" onClick={onKeep}>
          Keep booking
        </Button>
        <Button type="button" onClick={confirm} disabled={busy} className="bg-destructive text-white hover:bg-destructive/90">
          {busy ? "Cancelling…" : "Cancel booking"}
        </Button>
      </DialogFooter>
    </div>
  )
}
