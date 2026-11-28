"use client"

import { useEffect, useState } from "react"

import { TimeSelect } from "@/components/common/time-select"
import { SaveBar, SettingsCard, SettingsRow, useSave } from "@/components/settings/settings-ui"
import { Switch } from "@/components/ui/switch"
import type { OpeningHours } from "@/lib/bookings"
import { getSetting, saveSetting } from "@/lib/settings"
import type { DayKey } from "@/lib/time"

const DAYS: { key: DayKey; label: string }[] = [
  { key: "mon", label: "Monday" },
  { key: "tue", label: "Tuesday" },
  { key: "wed", label: "Wednesday" },
  { key: "thu", label: "Thursday" },
  { key: "fri", label: "Friday" },
  { key: "sat", label: "Saturday" },
  { key: "sun", label: "Sunday" },
]
const DEFAULT = Object.fromEntries(DAYS.map((d) => [d.key, { open: "10:00", close: "18:00" }])) as OpeningHours

export function OpeningHoursSection() {
  const [hours, setHours] = useState<OpeningHours | null>(null)
  const save = useSave()
  useEffect(() => {
    getSetting("opening_hours", DEFAULT).then(setHours)
  }, [])
  if (!hours) return <p className="text-[14px] text-muted-foreground">Loading…</p>

  const bad = DAYS.find((d) => !hours[d.key].closed && hours[d.key].close <= hours[d.key].open)
  return (
    <div className="flex flex-col gap-5">
      <SettingsCard footer="The Bookings calendar shows these hours, and baths can only be booked inside them.">
        {DAYS.map((d) => {
          const h = hours[d.key]
          const update = (patch: Partial<typeof h>) => setHours({ ...hours, [d.key]: { ...h, ...patch } })
          return (
            <SettingsRow key={d.key} label={d.label} hint={h.closed ? "Closed" : undefined}>
              {!h.closed ? (
                <>
                  <TimeSelect aria-label={`${d.label} opens`} className="w-[104px]" value={h.open} onChange={(v) => update({ open: v })} />
                  <span className="text-muted-foreground">–</span>
                  <TimeSelect aria-label={`${d.label} closes`} className="w-[104px]" value={h.close} onChange={(v) => update({ close: v })} />
                </>
              ) : null}
              <Switch aria-label={`Open on ${d.label}`} checked={!h.closed} onCheckedChange={(open) => update({ closed: !open })} />
            </SettingsRow>
          )
        })}
      </SettingsCard>
      <SaveBar
        {...save}
        onSave={() => (bad ? save.setError(`${bad.label}: closing time must be after opening time.`) : save.run(() => saveSetting("opening_hours", hours)))}
      />
    </div>
  )
}
