"use client"

import { Delete } from "lucide-react"
import { useEffect, useState } from "react"

import { cn } from "@/lib/utils"

type PinPadProps = {
  /** Called when 4 digits are entered. Return true if the PIN was right. */
  onComplete: (pin: string) => Promise<boolean>
  disabled?: boolean
}

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "del"] as const

/** 4 dots + a big round number pad. Keys fill berry pink while pressed; wrong PIN = dots shake and clear. */
export function PinPad({ onComplete, disabled = false }: PinPadProps) {
  const [pin, setPin] = useState("")
  const [checking, setChecking] = useState(false)
  const [shake, setShake] = useState(false)
  const locked = disabled || checking

  async function press(key: string) {
    if (locked) return
    if (key === "del") return setPin((p) => p.slice(0, -1))
    if (pin.length >= 4) return
    const next = pin + key
    setPin(next)
    if (next.length < 4) return

    setChecking(true)
    const ok = await onComplete(next).catch(() => false)
    setChecking(false)
    // Always start empty next time. (Next.js keeps visited pages alive in the
    // background, so without this the pad would still be "full" after Lock.)
    if (ok) setPin("")
    else {
      setShake(true)
      setTimeout(() => {
        setShake(false)
        setPin("")
      }, 450)
    }
  }

  // Also allow a hardware keyboard (iPad keyboard case)
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (/^[0-9]$/.test(e.key)) press(e.key)
      else if (e.key === "Backspace") press("del")
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  })

  return (
    <div className="flex flex-col items-center">
      <div
        role="status"
        aria-label={`${pin.length} of 4 digits entered`}
        className={cn("flex gap-4 py-2", shake && "animate-shake")}
      >
        {[0, 1, 2, 3].map((i) => (
          <span
            key={i}
            className={cn(
              "size-4 rounded-full border-2 transition-colors",
              shake
                ? "border-danger bg-danger"
                : i < pin.length
                  ? "pin-dot-on border-primary bg-primary"
                  : "border-line-strong bg-transparent"
            )}
          />
        ))}
      </div>

      <div className="mt-6 grid grid-cols-3 gap-4">
        {KEYS.map((key, i) =>
          key === "" ? (
            <span key={i} />
          ) : (
            <button
              key={i}
              type="button"
              disabled={locked}
              onClick={() => press(key)}
              aria-label={key === "del" ? "Delete" : key}
              className={cn(
                "flex size-[76px] items-center justify-center rounded-full text-[30px] font-normal select-none disabled:opacity-50",
                key === "del"
                  ? "text-muted-foreground"
                  : "pin-key border border-border bg-card shadow-[0_2px_10px_rgba(191,63,116,0.08)]"
              )}
            >
              {key === "del" ? <Delete className="size-7" strokeWidth={1.5} /> : key}
            </button>
          )
        )}
      </div>
    </div>
  )
}
