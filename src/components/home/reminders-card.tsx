"use client"

import { Check } from "lucide-react"

import { serviceLabel } from "@/components/bookings/booking-card"
import { PetAvatar } from "@/components/pets/pet-avatar"
import { WhatsAppSendButton } from "@/components/whatsapp/send-button"
import { useMessageSetup } from "@/components/whatsapp/use-message-setup"
import type { Booking } from "@/lib/bookings"
import { formatTime } from "@/lib/format"
import { bookingValues, fillTemplate, markReminderSent } from "@/lib/whatsapp"

/** Home: tomorrow's bookings that want a WhatsApp reminder, each with a Send button. */
export function RemindersCard({ bookings, onSent }: { bookings: Booking[]; onSent: () => void }) {
  const messages = useMessageSetup()
  if (bookings.length === 0) return null
  const left = bookings.filter((b) => !b.reminder_sent_at).length
  return (
    <section className="flex flex-col rounded-xl border border-border bg-card">
      <div className="flex items-center justify-between px-5 pt-4 pb-2">
        <h2 className="section-label">Reminders for tomorrow</h2>
        <span className="text-[13px] text-muted-foreground">{left === 0 ? "All sent" : `${left} to send`}</span>
      </div>
      <ul>
        {bookings.map((b) => (
          <li key={b.id} className="flex min-h-[64px] items-center gap-3 border-t border-line-soft px-5 py-2">
            <span className="w-12 shrink-0 text-[14px] font-semibold tabular-nums">{formatTime(b.start_at)}</span>
            <PetAvatar name={b.pet.name} icon="initial" color={b.tag_color ?? b.pet.avatar_color} size={38} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[15px] font-semibold">{b.pet.name}</span>
              <span className="block truncate text-[13px] text-muted-foreground">
                {b.customer.name} · {serviceLabel(b)}
              </span>
            </span>
            {b.reminder_sent_at ? (
              <span className="flex shrink-0 items-center gap-1 text-[13px] font-semibold text-success-ink">
                <Check className="size-4" strokeWidth={2.5} /> Sent
              </span>
            ) : messages ? (
              <WhatsAppSendButton
                className="shrink-0"
                phone={b.customer.phone_e164}
                text={fillTemplate(messages.templates.reminder, bookingValues(b, messages.shop))}
                onSent={() => markReminderSent(b.id).then(onSent).catch(() => {})}
              >
                Send
              </WhatsAppSendButton>
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  )
}
