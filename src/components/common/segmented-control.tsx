"use client"

import { cn } from "@/lib/utils"

type Option<T extends string> = { value: T; label: React.ReactNode }

/** iPadOS-style segmented control (e.g. Dog / Cat, Bath / Hotel). Each segment is 44px tall. */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  label,
  className,
}: {
  options: Option<T>[]
  value: T | null
  onChange: (value: T) => void
  /** Accessible name for the group */
  label: string
  className?: string
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={cn("flex h-[50px] rounded-lg bg-muted p-[3px]", className)}
    >
      {options.map((option) => {
        const selected = option.value === value
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(option.value)}
            className={cn(
              "flex-1 rounded-[9px] px-3 text-[14px] font-semibold transition-colors",
              selected ? "bg-card text-foreground shadow-[0_1px_3px_rgba(0,0,0,0.1)]" : "text-muted-foreground"
            )}
          >
            {option.label}
          </button>
        )
      })}
    </div>
  )
}
