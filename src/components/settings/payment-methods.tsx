"use client"

import { useEffect, useState } from "react"

import { SaveBar, SettingsCard, SettingsRow, useSave } from "@/components/settings/settings-ui"
import { Switch } from "@/components/ui/switch"
import { PAYMENT_LABEL, type PaymentMethod } from "@/lib/checkout"
import { ALL_METHODS_ON, getSetting, saveSetting, type PaymentMethodSettings } from "@/lib/settings"

export function PaymentMethodsSection() {
  const [methods, setMethods] = useState<PaymentMethodSettings | null>(null)
  const save = useSave()
  useEffect(() => {
    getSetting("payment_methods", ALL_METHODS_ON).then(setMethods)
  }, [])
  if (!methods) return <p className="text-[14px] text-muted-foreground">Loading…</p>
  const none = !Object.values(methods).some(Boolean)
  return (
    <div className="flex flex-col gap-5">
      <SettingsCard footer="Checkout shows only the methods that are on. Payments are recorded by staff; there is no card machine or payment gateway link yet.">
        {(Object.keys(PAYMENT_LABEL) as PaymentMethod[]).map((m) => (
          <SettingsRow key={m} label={PAYMENT_LABEL[m]}>
            <Switch aria-label={PAYMENT_LABEL[m]} checked={methods[m]} onCheckedChange={(on) => setMethods({ ...methods, [m]: on })} />
          </SettingsRow>
        ))}
      </SettingsCard>
      <SaveBar {...save} disabled={none} onSave={() => save.run(() => saveSetting("payment_methods", methods))} />
      {none ? <p className="text-[13px] text-danger">Keep at least one method on.</p> : null}
    </div>
  )
}
