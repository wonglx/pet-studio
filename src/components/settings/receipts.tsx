"use client"

import { useEffect, useState } from "react"

import { SaveBar, SettingsCard, useSave } from "@/components/settings/settings-ui"
import { Textarea } from "@/components/ui/textarea"
import { getSetting, saveSetting, type ReceiptSettings } from "@/lib/settings"

export function ReceiptsSection() {
  const [receipt, setReceipt] = useState<ReceiptSettings | null>(null)
  const save = useSave()
  useEffect(() => {
    getSetting("receipt", { footer: "" }).then(setReceipt)
  }, [])
  if (!receipt) return <p className="text-[14px] text-muted-foreground">Loading…</p>
  return (
    <div className="flex flex-col gap-5">
      <SettingsCard title="Message at the bottom of receipts" footer="Shown on the receipt after payment and in the WhatsApp receipt.">
        <div className="p-3">
          <Textarea aria-label="Receipt message" className="border-0" value={receipt.footer} onChange={(e) => setReceipt({ footer: e.target.value })} />
        </div>
      </SettingsCard>
      <SaveBar {...save} onSave={() => save.run(() => saveSetting("receipt", { footer: receipt.footer.trim() }))} />
    </div>
  )
}
