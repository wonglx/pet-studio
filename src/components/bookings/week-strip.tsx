"use client"

import { ChevronLeft, ChevronRight } from "lucide-react"

import { addDays, dayLabel, mondayOf } from "@/lib/time"
import { cn } from "@/lib/utils"

/**
 * Mon–Sun day tiles, like the lash app: rounded squares (60px on iPad),
 * selected day filled with the accent, today's weekday in the accent colour,
 * a small dot when the day has bookings. Arrows move a week.
 */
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
    <div className="flex min-w-0 items-center gap-1 md:gap-2">
      <button
        type="button"
        aria-label="Previous week"
        onClick={() => onSelect(addDays(selected, -7))}
        className="flex size-11 shrink-0 items-center justify-center rounded-xl"
      >
        <ChevronLeft className="size-5 text-muted-foreground" />
      </button>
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
              "flex h-[56px] min-w-0 flex-1 flex-col items-center justify-center rounded-[14px] md:h-[60px] md:w-[60px] md:flex-none",
              isSelected ? "bg-primary text-primary-foreground" : "border border-border bg-card"
            )}
          >
            <span
              className={cn(
                "text-[11px] md:text-[12px]",
                !isSelected && "text-muted-foreground",
                isToday && !isSelected && "font-bold text-primary"
              )}
            >
              {weekday}
            </span>
            <span className="text-[16px] leading-6 font-bold md:text-[18px]">{day}</span>
            <span
              className={cn(
                "size-1 rounded-full",
                counts?.[d] ? (isSelected ? "bg-primary-foreground" : "bg-primary") : "bg-transparent"
              )}
            />
          </button>
        )
      })}
      <button
        type="button"
        aria-label="Next week"
        onClick={() => onSelect(addDays(selected, 7))}
        className="flex size-11 shrink-0 items-center justify-center rounded-xl"
      >
        <ChevronRight className="size-5 text-muted-foreground" />
      </button>
    </div>
  )
}
