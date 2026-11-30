"use client"

import { Check } from "lucide-react"
import { useState } from "react"

import { FormError } from "@/components/common/field"
import { Button } from "@/components/ui/button"
import { settingsErrorMessage } from "@/lib/settings"
import { cn } from "@/lib/utils"

/** A white grouped card, like iPad Settings. */
export function SettingsCard({ title, footer, children, className }: { title?: string; footer?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn("flex flex-col gap-2", className)}>
      {title ? <h3 className="section-label px-1">{title}</h3> : null}
      <div className="overflow-hidden rounded-xl border border-border bg-card">{children}</div>
      {footer ? <p className="px-1 text-[12px] text-muted-foreground">{footer}</p> : null}
    </section>
  )
}

/** One row inside a SettingsCard: label on the left, control on the right. */
export function SettingsRow({ label, hint, children }: { label: React.ReactNode; hint?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex min-h-[56px] items-center justify-between gap-4 border-t border-line-soft px-4 py-2 first:border-t-0">
      <div className="min-w-0">
        <div className="text-[15px]">{label}</div>
        {hint ? <div className="text-[12px] text-muted-foreground">{hint}</div> : null}
      </div>
      <div className="flex shrink-0 items-center gap-2">{children}</div>
    </div>
  )
}

/** Save button with "Saved" tick and friendly errors. `run` does the saving. */
export function useSave() {
  const [state, setState] = useState<"idle" | "saving" | "saved">("idle")
  const [error, setError] = useState<string | null>(null)
  async function run(save: () => Promise<void>) {
    setState("saving")
    setError(null)
    try {
      await save()
      setState("saved")
      setTimeout(() => setState((s) => (s === "saved" ? "idle" : s)), 2500)
      return true
    } catch (err) {
      setError(settingsErrorMessage(err as { code?: string; message?: string }))
      setState("idle")
      return false
    }
  }
  return { state, error, run, setError }
}

export function SaveBar({ state, error, onSave, label = "Save", disabled }: { state: "idle" | "saving" | "saved"; error: string | null; onSave: () => void; label?: string; disabled?: boolean }) {
  return (
    <div className="flex flex-col gap-2">
      <FormError message={error} />
      <div className="flex items-center justify-end gap-3">
        {state === "saved" ? (
          <span role="status" className="flex items-center gap-1 text-[14px] font-semibold text-success-ink">
            <Check className="size-4" strokeWidth={2.5} /> Saved
          </span>
        ) : null}
        <Button onClick={onSave} disabled={disabled || state === "saving"} className="min-w-28">
          {state === "saving" ? "Saving…" : label}
        </Button>
      </div>
    </div>
  )
}

/** Money / number input that keeps what staff type until they save. */
export function NumberInput({ value, onChange, prefix, suffix, step = "0.01", label, className }: { value: string; onChange: (v: string) => void; prefix?: string; suffix?: string; step?: string; label: string; className?: string }) {
  return (
    <span className={cn("flex h-11 items-center gap-1.5 rounded-lg border border-input bg-card px-3 focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50", className)}>
      {prefix ? <span className="text-[14px] text-muted-foreground">{prefix}</span> : null}
      <input
        type="number"
        inputMode="decimal"
        min="0"
        step={step}
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-16 bg-transparent text-right text-base tabular-nums outline-none"
      />
      {suffix ? <span className="text-[14px] text-muted-foreground">{suffix}</span> : null}
    </span>
  )
}

/** Valid money: a number from 0 up, at most 2 decimals. */
export function isMoney(v: string) {
  return /^\d+(\.\d{1,2})?$/.test(v.trim())
}
