"use client"

import { ChevronLeft, ChevronRight } from "lucide-react"

import { Button } from "@/components/ui/button"
import { addDays, dayLabel, mondayOf } from "@/lib/time"
import { cn } from "@/lib/utils"

/** Mon–Sun strip. Selected day = blue; today = blue text. Arrows move a week. */
export function WeekStrip({
  selected,
  today,
  onSelect,
  counts,
}: {
  selected: string
  today: string
  onSelect: (date: string) => void
  /** Number of bookings per date, shown as a small dot */
  counts?: Record<string, number>
}) {
  const monday = mondayOf(selected)
  const days = Array.from({ length: 7 }, (_, i) => addDays(monday, i))
  return (
    <div className="flex items-center gap-1 rounded-xl border border-border bg-card p-1.5">
      <Button variant="ghost" size="icon" aria-label="Previous week" onClick={() => onSelect(addDays(selected, -7))}>
        <ChevronLeft className="size-5" />
      </Button>
      <div className="grid flex-1 grid-cols-7 gap-1">
        {days.map((d) => {
          const { weekday, day } = dayLabel(d)
          const isSelected = d === selected
          const isToday = d === today
          return (
            <button
              key={d}
              type="button"
              onClick={() => onSelect(d)}
              aria-pressed={isSelected}
              aria-label={`${weekday} ${day}${isToday ? " (today)" : ""}`}
              className={cn(
                "flex h-14 flex-col items-center justify-center rounded-lg transition-colors",
                isSelected ? "bg-primary text-primary-foreground" : isToday ? "text-primary" : "text-foreground active:bg-muted"
              )}
            >
              <span className={cn("text-[11px] font-semibold uppercase", !isSelected && "text-muted-foreground", isToday && !isSelected && "text-primary")}>
                {weekday}
              </span>
              <span className="text-[17px] leading-6 font-bold">{day}</span>
              <span
                className={cn(
                  "size-1.5 rounded-full",
                  counts?.[d] ? (isSelected ? "bg-primary-foreground" : "bg-primary") : "bg-transparent"
                )}
              />
            </button>
          )
        })}
      </div>
      <Button variant="ghost" size="icon" aria-label="Next week" onClick={() => onSelect(addDays(selected, 7))}>
        <ChevronRight className="size-5" />
      </Button>
    </div>
  )
}
