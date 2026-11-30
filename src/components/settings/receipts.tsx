"use client"

import { useEffect, useState } from "react"

import { SegmentedControl } from "@/components/common/segmented-control"
import { SaveBar, SettingsCard, useSave } from "@/components/settings/settings-ui"
import { Textarea } from "@/components/ui/textarea"
import { DEFAULT_RECEIPT, getSetting, saveSetting, type ReceiptPaper, type ReceiptSettings } from "@/lib/settings"

const PAPER_OPTIONS: { value: ReceiptPaper; label: string }[] = [
  { value: "58", label: "58mm roll" },
  { value: "80", label: "80mm roll" },
  { value: "a4", label: "A4 paper" },
]

export function ReceiptsSection() {
  const [receipt, setReceipt] = useState<ReceiptSettings | null>(null)
  const save = useSave()
  useEffect(() => {
    getSetting("receipt", DEFAULT_RECEIPT).then(setReceipt)
  }, [])
  if (!receipt) return <p className="text-[14px] text-muted-foreground">Loading…</p>
  return (
    <div className="flex flex-col gap-5">
      <SettingsCard
        title="Paper size for printing"
        footer="Pick the paper in your printer. Small receipt printers use a 58mm or 80mm roll; a normal printer uses A4."
      >
        <div className="p-3">
          <SegmentedControl
            label="Paper size"
            options={PAPER_OPTIONS}
            value={receipt.paper}
            onChange={(paper) => setReceipt({ ...receipt, paper })}
          />
        </div>
      </SettingsCard>
      <SettingsCard title="Message at the bottom of receipts" footer="Shown on the receipt after payment and in the WhatsApp receipt.">
        <div className="p-3">
          <Textarea aria-label="Receipt message" className="border-0" value={receipt.footer} onChange={(e) => setReceipt({ ...receipt, footer: e.target.value })} />
        </div>
      </SettingsCard>
      <SaveBar {...save} onSave={() => save.run(() => saveSetting("receipt", { footer: receipt.footer.trim(), paper: receipt.paper }))} />
    </div>
  )
}
