"use client"

import { Clock, Pencil, Receipt, RotateCcw, UserRound } from "lucide-react"
import Link from "next/link"
import { useState } from "react"

import { FormError } from "@/components/common/field"
import { TagPill } from "@/components/common/tag-pill"
import { serviceLabel } from "@/components/bookings/booking-card"
import { CancelBookingDialog } from "@/components/bookings/cancel-booking-dialog"
import { ChangeTimeDialog } from "@/components/bookings/change-time-dialog"
import { PetAvatar } from "@/components/pets/pet-avatar"
import { useStaff } from "@/components/staff/staff-provider"
import { useMessageSetup } from "@/components/whatsapp/use-message-setup"
import { WhatsAppSendButton } from "@/components/whatsapp/send-button"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import {
  CANCEL_REASON_LABEL,
  MOVE_REASON_LABEL,
  bookingErrorMessage,
  bookingTotal,
  extraNightsOwed,
  nightsOverpaid,
  restoreBooking,
  setBookingStatus,
  statusText,
  type Booking,
} from "@/lib/bookings"
import { formatDay, formatMoney, formatTime } from "@/lib/format"
import { SIZE_LABEL } from "@/lib/pets"
import { bookingValues, fillTemplate, markReminderSent } from "@/lib/whatsapp"
import { formatPhone } from "@/lib/phone"
import { klDate } from "@/lib/time"

const STATUS_TONE = {
  pending: "neutral",
  confirmed: "accent",
  in_progress: "warn",
  done: "success",
  checked_out: "success",
  cancelled: "neutral",
} as const

/** Tap a booking: pet, service, time, staff, owner, reminder, price, and actions. */
export function BookingDetailsDialog({
  booking,
  onClose,
  onChanged,
  onEdit,
}: {
  booking: Booking | null
  onClose: () => void
  /** Reload the calendar after a change */
  onChanged: () => void
  onEdit: (b: Booking) => void
}) {
  const { isOwner } = useStaff()
  const [cancelOpen, setCancelOpen] = useState(false)
  const [timeOpen, setTimeOpen] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const messages = useMessageSetup()
  // Reminder sent from this window just now (before the calendar reloads)
  const [reminderSentFor, setReminderSentFor] = useState<string | null>(null)

  async function run(action: () => Promise<void>) {
    setBusy(true)
    setError(null)
    try {
      await action()
      onChanged()
      onClose()
    } catch (err) {
      setError(bookingErrorMessage(err as { code?: string; message?: string }))
    } finally {
      setBusy(false)
    }
  }

  const b = booking
  const paid = Boolean(b && b.invoices?.length)
  // Started bookings can still be moved; done-but-unpaid baths can still be cancelled.
  // Hotel stays can be changed or extended any time, even after they are paid / checked out.
  const canMove = Boolean(
    b && (b.kind === "hotel" ? b.status !== "cancelled" : !paid && ["pending", "confirmed", "in_progress"].includes(b.status))
  )
  const owed = b ? extraNightsOwed(b) : 0
  const overpaid = b ? nightsOverpaid(b) : 0
  const perNight = b && b.nights ? Number(b.base_price) / b.nights : 0
  const canCancel = Boolean(b && !paid && ["pending", "confirmed", "in_progress", "done"].includes(b.status))
  return (
    <>
      <Dialog open={Boolean(b) && !cancelOpen && !timeOpen} onOpenChange={(o) => !o && (setError(null), onClose())}>
        <DialogContent>
          {b ? (
            <div className="flex flex-col gap-4">
              <DialogHeader className="flex-row items-center gap-3">
                <PetAvatar name={b.pet.name} icon={b.pet.avatar_icon} color={b.pet.avatar_color} size={52} />
                <div className="min-w-0">
                  <DialogTitle>{b.pet.name}</DialogTitle>
                  <DialogDescription className="mt-1">
                    {[b.pet.breed, SIZE_LABEL[b.pet.size]].filter(Boolean).join(" · ")}
                  </DialogDescription>
                </div>
              </DialogHeader>

              <div className="flex flex-wrap gap-1.5">
                <TagPill tone={STATUS_TONE[b.status]}>{statusText(b)}</TagPill>
                {b.pet.allergies ? <TagPill tone="danger">Allergy: {b.pet.allergies}</TagPill> : null}
                {b.pet.behaviour_notes ? <TagPill tone="warn">{b.pet.behaviour_notes}</TagPill> : null}
              </div>

              {b.status === "cancelled" ? (
                <p className="rounded-lg bg-muted px-3.5 py-2.5 text-[13px] text-muted-foreground">
                  Cancelled{b.cancelled_at ? ` on ${formatDay(b.cancelled_at)}` : ""}
                  {b.cancel_reason ? ` · ${CANCEL_REASON_LABEL[b.cancel_reason]}` : ""}
                  {b.cancel_note ? ` · ${b.cancel_note}` : ""}
                </p>
              ) : null}

              <dl className="rounded-xl border border-border text-[14px]">
                <Row label="Service">{b.kind === "bath" && b.bath ? b.bath.name : serviceLabel(b)}</Row>
                {b.kind === "hotel" ? (
                  <>
                    <Row label="Check-in">{`${formatDay(b.start_at)}, ${formatTime(b.start_at)}`}</Row>
                    <Row label="Check-out">{`${formatDay(b.end_at)}, ${formatTime(b.end_at)}`}</Row>
                    <Row label="Nights">{b.nights ?? "—"}</Row>
                  </>
                ) : (
                  <Row label="Time">{`${formatDay(b.start_at)}, ${formatTime(b.start_at)}–${formatTime(b.end_at)}`}</Row>
                )}
                {b.original_start_at ? (
                  <Row label="Moved">
                    from{" "}
                    {b.kind === "hotel"
                      ? `${formatDay(b.original_start_at)} – ${formatDay(b.original_end_at ?? b.original_start_at)}`
                      : `${klDate(b.original_start_at) === klDate(b.start_at) ? "" : `${formatDay(b.original_start_at)}, `}${formatTime(b.original_start_at)}`}
                    {b.move_reason ? ` · ${MOVE_REASON_LABEL[b.move_reason]}` : ""}
                  </Row>
                ) : null}
                <Row label="Staff">{b.staff?.name ?? "Unassigned"}</Row>
                <Row label="Owner">
                  {b.customer.name} ·{" "}
                  <a href={`tel:${b.customer.phone_e164}`} className="text-primary">
                    {formatPhone(b.customer.phone_e164)}
                  </a>
                </Row>
                <Row label="Reminder">
                  {reminderSentFor === b.id
                    ? "Sent just now"
                    : b.reminder_sent_at
                      ? `Sent ${formatDay(b.reminder_sent_at)}`
                      : b.whatsapp_reminder
                        ? "Not sent yet"
                        : "Off"}
                </Row>
                {b.notes ? <Row label="Notes">{b.notes}</Row> : null}
                <Row label={b.kind === "hotel" ? `Room · ${b.nights ?? 1} night${(b.nights ?? 1) > 1 ? "s" : ""}` : "Bath"}>
                  {formatMoney(b.base_price)}
                </Row>
                {b.booking_addons.map((a) => (
                  <Row key={a.service.id} label={a.service.name}>
                    {formatMoney(a.price)}
                  </Row>
                ))}
                <Row label={<span className="font-bold text-foreground">Total</span>}>
                  <span className="font-bold">{formatMoney(bookingTotal(b))}</span>
                </Row>
                {owed > 0 ? (
                  <Row label={<span className="font-semibold text-warn">To pay</span>}>
                    <span className="font-semibold text-warn">
                      {owed} extra night{owed > 1 ? "s" : ""} · {formatMoney(perNight * owed)}
                    </span>
                  </Row>
                ) : null}
              </dl>

              {owed > 0 ? (
                <p className="rounded-xl bg-warn-soft px-3.5 py-2.5 text-[13px] text-warn">
                  {b.paid_nights} night{(b.paid_nights ?? 0) > 1 ? "s" : ""} already paid. The stay is now longer, so press{" "}
                  <b>Pay extra</b> for the other {owed} night{owed > 1 ? "s" : ""}. It goes on a new receipt.
                </p>
              ) : overpaid > 0 ? (
                <p className="rounded-xl bg-accent px-3.5 py-2.5 text-[13px] text-accent-foreground">
                  {b.paid_nights} nights were paid but the stay is now {b.nights ?? 1} night{(b.nights ?? 1) > 1 ? "s" : ""}. To give money
                  back, open the receipt (Checkout) and press <b>Refund</b>.
                </p>
              ) : null}

              {/* WhatsApp: opens the chat with the message ready; staff press Send */}
              {b.status !== "cancelled" && messages ? (
                <div className="flex flex-col gap-2">
                  <p className="section-label">Send on WhatsApp</p>
                  <div className="grid grid-cols-3 gap-2">
                    {(["confirmation", "reminder", "ready"] as const).map((k) => (
                      <WhatsAppSendButton
                        key={k}
                        phone={b.customer.phone_e164}
                        text={fillTemplate(messages.templates[k], bookingValues(b, messages.shop))}
                        className="px-2"
                        onSent={
                          k === "reminder"
                            ? () =>
                                markReminderSent(b.id)
                                  .then(() => {
                                    setReminderSentFor(b.id)
                                    onChanged()
                                  })
                                  .catch(() => {})
                            : undefined
                        }
                      >
                        {k === "confirmation" ? "Confirmed" : k === "reminder" ? "Reminder" : "Ready"}
                      </WhatsAppSendButton>
                    ))}
                  </div>
                </div>
              ) : null}

              <FormError message={error} />

              {/* Next step for this booking */}
              {b.status === "pending" ? (
                <Button disabled={busy} onClick={() => run(() => setBookingStatus(b.id, "confirmed"))}>
                  Confirm booking
                </Button>
              ) : b.status === "confirmed" ? (
                <Button disabled={busy} onClick={() => run(() => setBookingStatus(b.id, "in_progress"))}>
                  {b.kind === "hotel" ? "Check in" : "Start bath"}
                </Button>
              ) : b.status === "in_progress" && b.kind === "bath" ? (
                <Button disabled={busy} onClick={() => run(() => setBookingStatus(b.id, "done"))}>
                  Mark as done
                </Button>
              ) : null}

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                <Button
                  variant="secondary"
                  disabled={b.status === "cancelled" || b.status === "checked_out" || paid}
                  onClick={() => onEdit(b)}
                >
                  <Pencil className="size-4" /> Edit
                </Button>
                <Button variant="secondary" disabled={!canMove} onClick={() => setTimeOpen(true)}>
                  <Clock className="size-4" /> Change time
                </Button>
                <Button asChild variant="secondary">
                  <Link href={`/customers?pet=${b.pet.id}`}>
                    <UserRound className="size-4" /> Pet profile
                  </Link>
                </Button>
                <Button asChild variant="secondary">
                  <Link href={`/checkout?booking=${b.id}`}>
                    <Receipt className="size-4" /> {owed > 0 ? "Pay extra" : "Checkout"}
                  </Link>
                </Button>
              </div>

              <DialogFooter className="sm:justify-stretch">
                {b.status === "cancelled" ? (
                  isOwner ? (
                    <Button variant="secondary" className="w-full" disabled={busy} onClick={() => run(() => restoreBooking(b.id))}>
                      <RotateCcw className="size-4" /> Restore booking
                    </Button>
                  ) : null
                ) : canCancel ? (
                  <Button variant="destructive" className="w-full" onClick={() => setCancelOpen(true)}>
                    Cancel booking
                  </Button>
                ) : null}
              </DialogFooter>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>

      {b ? (
        <ChangeTimeDialog
          booking={b}
          open={timeOpen}
          onOpenChange={setTimeOpen}
          onSaved={() => {
            setTimeOpen(false)
            onChanged()
            onClose()
          }}
        />
      ) : null}

      {b ? (
        <CancelBookingDialog
          booking={b}
          open={cancelOpen}
          onOpenChange={setCancelOpen}
          onCancelled={() => {
            setCancelOpen(false)
            onChanged()
            onClose()
          }}
        />
      ) : null}
    </>
  )
}

function Row({ label, children }: { label: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 border-t border-line-soft px-4 py-2.5 first:border-t-0">
      <dt className="shrink-0 text-muted-foreground">{label}</dt>
      <dd className="min-w-0 text-right">{children}</dd>
    </div>
  )
}
