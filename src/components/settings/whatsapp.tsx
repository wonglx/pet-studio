"use client"

import { useEffect, useState } from "react"

import { TagPill } from "@/components/common/tag-pill"
import { TimeSelect } from "@/components/common/time-select"
import { SaveBar, SettingsCard, SettingsRow, useSave } from "@/components/settings/settings-ui"
import { Button } from "@/components/ui/button"
import { formatDay, formatTime } from "@/lib/format"
import { formatPhone } from "@/lib/phone"
import { getSetting, listMessages, retryMessage, saveSetting, type MessageRow, type WhatsAppSettings } from "@/lib/settings"

const TEMPLATE_LABEL: Record<string, string> = {
  booking_reminder: "Reminder (day before)",
  booking_confirmation: "Booking confirmed",
  booking_cancelled: "Booking cancelled",
  ready_for_pickup: "Ready for pick-up",
  receipt: "Receipt",
}

export function WhatsAppSection() {
  const [settings, setSettings] = useState<WhatsAppSettings | null>(null)
  const [messages, setMessages] = useState<MessageRow[] | null>(null)
  const save = useSave()
  const retry = useSave()

  const loadMessages = () => listMessages().then(setMessages).catch(() => setMessages([]))
  useEffect(() => {
    getSetting("whatsapp", { reminder_send_time: "10:00", reminder_days_before: 1 }).then(setSettings)
    listMessages().then(setMessages).catch(() => setMessages([]))
  }, [])

  if (!settings) return <p className="text-[14px] text-muted-foreground">Loading…</p>
  return (
    <div className="flex flex-col gap-5">
      <p className="rounded-lg bg-warn-soft px-3.5 py-2.5 text-[13px] text-warn">
        WhatsApp is not connected yet (build step 9, after Meta approves the business account). Until then messages wait in the list below.
      </p>
      <SettingsCard footer="Reminders go to customers whose booking has the WhatsApp reminder switched on.">
        <SettingsRow label="Send reminders at">
          <TimeSelect aria-label="Reminder time" className="w-[104px]" from="07:00" to="21:00" value={settings.reminder_send_time} onChange={(v) => setSettings({ ...settings, reminder_send_time: v })} />
        </SettingsRow>
        <SettingsRow label="Days before the booking">
          <select
            aria-label="Days before"
            value={settings.reminder_days_before}
            onChange={(e) => setSettings({ ...settings, reminder_days_before: Number(e.target.value) })}
            className="h-11 rounded-lg border border-input bg-card px-3 text-base"
          >
            <option value={1}>1 day</option>
            <option value={2}>2 days</option>
          </select>
        </SettingsRow>
      </SettingsCard>
      <SaveBar {...save} onSave={() => save.run(() => saveSetting("whatsapp", settings))} />

      <SettingsCard title="Messages">
        {messages === null ? (
          <p className="p-4 text-[14px] text-muted-foreground">Loading…</p>
        ) : messages.length === 0 ? (
          <p className="p-4 text-[14px] text-muted-foreground">No messages yet.</p>
        ) : (
          messages.map((m) => (
            <SettingsRow
              key={m.id}
              label={TEMPLATE_LABEL[m.template] ?? m.template}
              hint={`${formatPhone(m.to_phone)} · ${formatDay(m.created_at)}, ${formatTime(m.created_at)}${m.error ? ` · ${m.error}` : ""}`}
            >
              <TagPill tone={m.status === "sent" ? "success" : m.status === "failed" ? "danger" : "neutral"}>
                {m.status === "queued" ? "Waiting" : m.status === "sent" ? "Sent" : "Failed"}
              </TagPill>
              {m.status === "failed" ? (
                <Button variant="secondary" disabled={retry.state === "saving"} onClick={() => retry.run(() => retryMessage(m.id)).then(loadMessages)}>
                  Retry
                </Button>
              ) : null}
            </SettingsRow>
          ))
        )}
      </SettingsCard>
    </div>
  )
}
