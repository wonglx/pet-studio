"use client"

import { Download } from "lucide-react"
import { useState } from "react"

import { FormError } from "@/components/common/field"
import { SettingsCard, SettingsRow } from "@/components/settings/settings-ui"
import { Button } from "@/components/ui/button"
import { EXPORTS, exportRows, toCsv, type ExportKey } from "@/lib/settings"
import { klDate } from "@/lib/time"

/** Download the shop's data as CSV files (open in Excel, Numbers or Google Sheets). */
export function DataBackupSection() {
  const [busy, setBusy] = useState<ExportKey | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function download(key: ExportKey) {
    setBusy(key)
    setError(null)
    try {
      const csv = toCsv(await exportRows(key))
      const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }))
      const a = document.createElement("a")
      a.href = url
      a.download = `pet-studio-${key}-${klDate()}.csv`
      a.click()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch {
      setError("Could not download. Check the internet connection and try again.")
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <SettingsCard footer="Files open in Excel, Numbers or Google Sheets. Download them now and then (for example once a month) to keep your own copy.">
        {(Object.keys(EXPORTS) as ExportKey[]).map((k) => (
          <SettingsRow key={k} label={EXPORTS[k].label}>
            <Button variant="secondary" disabled={busy !== null} onClick={() => download(k)}>
              <Download className="size-4" /> {busy === k ? "Preparing…" : "Download CSV"}
            </Button>
          </SettingsRow>
        ))}
      </SettingsCard>
      <FormError message={error} />
    </div>
  )
}
