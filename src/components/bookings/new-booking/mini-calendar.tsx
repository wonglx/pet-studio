"use client"

import { ChevronLeft, ChevronRight } from "lucide-react"
import { useState } from "react"

import { Button } from "@/components/ui/button"
import { addDays, dayLabel, mondayOf } from "@/lib/time"
import { cn } from "@/lib/utils"

const WEEKDAYS = ["M", "T", "W", "T", "F", "S", "S"]

/**
 * Two-week calendar. "single": pick one day (bath).
 * "range": first tap = check-in, second tap = check-out (hotel), with the range highlighted.
 */
export function MiniCalendar({
  mode,
  start,
  end,
  minDate,
  onChange,
}: {
  mode: "single" | "range"
  start: string
  end?: string
  /** Days before this are disabled */
  minDate: string
  onChange: (start: string, end?: string) => void
}) {
  const [anchor, setAnchor] = useState(() => mondayOf(start))
  // In range mode, the next tap picks the check-out if a check-in was just tapped
  const [pickingEnd, setPickingEnd] = useState(false)
  const days = Array.from({ length: 14 }, (_, i) => addDays(anchor, i))
  const first = dayLabel(days[0])
  const last = dayLabel(days[13])

  function tap(d: string) {
    if (mode === "single") return onChange(d)
    if (pickingEnd && d > start) {
      setPickingEnd(false)
      return onChange(start, d)
    }
    setPickingEnd(true)
    onChange(d, addDays(d, 1))
  }

  return (
    <div className="rounded-xl border border-border p-3">
      <div className="mb-2 flex items-center justify-between">
        <Button variant="ghost" size="icon" aria-label="Earlier" onClick={() => setAnchor(addDays(anchor, -7))}>
          <ChevronLeft className="size-5" />
        </Button>
        <p className="text-[14px] font-semibold">
          {first.day} {first.month} – {last.day} {last.month}
        </p>
        <Button variant="ghost" size="icon" aria-label="Later" onClick={() => setAnchor(addDays(anchor, 7))}>
          <ChevronRight className="size-5" />
        </Button>
      </div>
      <div className="grid grid-cols-7 gap-y-1 text-center">
        {WEEKDAYS.map((w, i) => (
          <span key={i} className="text-[11px] font-semibold text-muted-foreground">
            {w}
          </span>
        ))}
        {days.map((d) => {
          const isStart = d === start
          const isEnd = mode === "range" && d === end
          const inRange = mode === "range" && end && d > start && d < end
          const disabled = d < minDate
          return (
            <div
              key={d}
              className={cn(
                "flex justify-center",
                inRange && "bg-accent",
                isStart && mode === "range" && end && end > start && "rounded-l-full bg-accent",
                isEnd && "rounded-r-full bg-accent"
              )}
            >
              <button
                type="button"
                disabled={disabled}
                onClick={() => tap(d)}
                aria-pressed={isStart || isEnd}
                aria-label={`${dayLabel(d).weekday} ${dayLabel(d).day} ${dayLabel(d).month}`}
                className={cn(
                  "size-11 rounded-full text-[15px] font-semibold transition-colors disabled:text-line-strong",
                  isStart || isEnd ? "bg-primary text-primary-foreground" : "active:bg-muted"
                )}
              >
                {dayLabel(d).day}
              </button>
            </div>
          )
        })}
      </div>
      {mode === "range" ? (
        <p className="mt-2 text-center text-[12px] text-muted-foreground">
          {pickingEnd ? "Now tap the check-out day" : "Tap the check-in day, then the check-out day"}
        </p>
      ) : null}
    </div>
  )
}
