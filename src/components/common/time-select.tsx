"use client"

import { ChevronDown } from "lucide-react"

import { hhmm, minutes } from "@/lib/time"
import { cn } from "@/lib/utils"

/**
 * 24-hour time picker ("15:00"), always the same on every device.
 * (The phone's own time picker can show AM/PM, which CLAUDE.md does not allow.)
 */
export function TimeSelect({
  value,
  onChange,
  from = "06:00",
  to = "22:00",
  step = 30,
  className,
  ...props
}: {
  value: string
  onChange: (value: string) => void
  from?: string
  to?: string
  step?: number
  className?: string
} & Omit<React.ComponentProps<"select">, "value" | "onChange">) {
  const options: string[] = []
  for (let t = minutes(from); t <= minutes(to); t += step) options.push(hhmm(t))
  if (!options.includes(value)) options.push(value)
  options.sort()
  return (
    <div className={cn("relative", className)}>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-11 w-full appearance-none rounded-lg border border-input bg-card px-3.5 pr-9 text-base tabular-nums outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
        {...props}
      >
        {options.map((t) => (
          <option key={t} value={t}>
            {t}
          </option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted-foreground" />
    </div>
  )
}
