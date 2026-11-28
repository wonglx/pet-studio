"use client"

import { useEffect, useState } from "react"

import { SaveBar, SettingsCard, SettingsRow, useSave } from "@/components/settings/settings-ui"
import { Input } from "@/components/ui/input"
import { formatPhone, toE164 } from "@/lib/phone"
import { getSetting, saveSetting, type ShopDetails } from "@/lib/settings"

const DEFAULT: ShopDetails = { name: "Joey's Pet Studio", tagline: "Pet Boarding · Bath", phone_e164: "", address: "" }

export function ShopDetailsSection() {
  const [shop, setShop] = useState<ShopDetails | null>(null)
  const [phone, setPhone] = useState("")
  const save = useSave()

  useEffect(() => {
    getSetting("shop", DEFAULT).then((s) => {
      setShop(s)
      setPhone(s.phone_e164 ? formatPhone(s.phone_e164) : "")
    })
  }, [])

  if (!shop) return <p className="text-[14px] text-muted-foreground">Loading…</p>
  const set = (k: keyof ShopDetails) => (e: React.ChangeEvent<HTMLInputElement>) => setShop({ ...shop, [k]: e.target.value })

  return (
    <div className="flex flex-col gap-5">
      <SettingsCard footer="Shown on receipts and WhatsApp messages.">
        <SettingsRow label="Shop name">
          <Input aria-label="Shop name" className="w-72" value={shop.name} onChange={set("name")} />
        </SettingsRow>
        <SettingsRow label="Tagline">
          <Input aria-label="Tagline" className="w-72" value={shop.tagline} onChange={set("tagline")} />
        </SettingsRow>
        <SettingsRow label="Phone">
          <Input aria-label="Shop phone" type="tel" className="w-72" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="03-1234 5678" />
        </SettingsRow>
        <SettingsRow label="Address">
          <Input aria-label="Address" className="w-72" value={shop.address} onChange={set("address")} />
        </SettingsRow>
      </SettingsCard>
      <SaveBar
        {...save}
        onSave={() => {
          const e164 = phone.trim() ? toE164(phone) : ""
          if (e164 === null) return save.setError("Enter the phone like 03-1234 5678 or 012-345 6789.")
          save.run(() => saveSetting("shop", { ...shop, name: shop.name.trim(), phone_e164: e164 }))
        }}
        disabled={!shop.name.trim()}
      />
    </div>
  )
}
