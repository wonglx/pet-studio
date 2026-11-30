"use client"

import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { EmptyNote } from "@/components/common/empty-note"
import { useCallback, useEffect, useMemo, useState } from "react"

import { BookingCard } from "@/components/bookings/booking-card"
import { BookingDetailsDialog } from "@/components/bookings/booking-details-dialog"
import { DayView } from "@/components/bookings/day-view"
import { HotelDayStrip, hotelEvent } from "@/components/bookings/hotel-day-strip"
import { MonthView } from "@/components/bookings/month-view"
import { NewBookingDialog } from "@/components/bookings/new-booking/new-booking-dialog"
import { WeekStrip } from "@/components/bookings/week-strip"
import { WeekView, bookingsOnDay } from "@/components/bookings/week-view"
import { SegmentedControl } from "@/components/common/segmented-control"
import { PageHeader } from "@/components/layout/page-header"
import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"
import { getBookingSetup, listBookings, type Booking, type BookingSetup } from "@/lib/bookings"
import { formatDay } from "@/lib/format"
import { addDays, dayKey, klDate, klMinutes, mondayOf, monthStart, toIso } from "@/lib/time"

type View = "day" | "week" | "month"

/** The dates to load for a view: [from, to) */
function rangeFor(view: View, date: string): [string, string] {
  if (view === "day") return [date, addDays(date, 1)]
  if (view === "week") return [mondayOf(date), addDays(mondayOf(date), 7)]
  const start = mondayOf(monthStart(date))
  return [start, addDays(start, 42)]
}

export function BookingsScreen() {
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()

  const [today, setToday] = useState(() => klDate())
  const [nowMin, setNowMin] = useState(() => klMinutes(new Date()))
  const [date, setDate] = useState(today)
  const [view, setView] = useState<View>("day")
  const [showCancelled, setShowCancelled] = useState(false)
  const [phoneStaff, setPhoneStaff] = useState<string>("all")

  const [setup, setSetup] = useState<BookingSetup | null>(null)
  const [bookings, setBookings] = useState<Booking[] | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)

  const [details, setDetails] = useState<Booking | null>(null)
  const [editing, setEditing] = useState<Booking | null>(null)
  const [newOpen, setNewOpen] = useState(false)

  // Clock for the now-line (moves every minute) and for "today"
  useEffect(() => {
    const timer = setInterval(() => {
      setNowMin(klMinutes(new Date()))
      setToday(klDate())
    }, 30_000)
    return () => clearInterval(timer)
  }, [])

  useEffect(() => {
    getBookingSetup()
      .then(setSetup)
      .catch((e: { message?: string }) => setLoadError(e?.message ?? "unknown error"))
  }, [])

  // On phones the screen always shows one day
  const [from, to] = rangeFor(view, date)
  const load = useCallback(() => {
    listBookings(toIso(from, "00:00"), toIso(to, "00:00"))
      .then((rows) => {
        setBookings(rows)
        setLoadError(null)
      })
      .catch((e: { message?: string }) => setLoadError(e?.message ?? "unknown error"))
  }, [from, to])

  useEffect(load, [load])

  // The New Booking window is open while the address says /bookings?new=1
  // (from the + button) or ?new=1&pet=... (from a pet profile), or while editing.
  const wantsNew = params.get("new") === "1"
  const wantsPet = params.get("pet")
  const dialogOpen = newOpen || wantsNew
  const closeDialog = () => {
    setNewOpen(false)
    setEditing(null)
    if (wantsNew) router.replace(pathname, { scroll: false })
  }

  const visible = useMemo(
    () => (bookings ?? []).filter((b) => showCancelled || b.status !== "cancelled"),
    [bookings, showCancelled]
  )
  const dayBaths = visible.filter((b) => b.kind === "bath" && klDate(b.start_at) === date)
  const dayStays = visible.filter((b) => b.kind === "hotel" && klDate(b.start_at) <= date && klDate(b.end_at) >= date)
  const counts = useMemo(() => {
    const c: Record<string, number> = {}
    for (let i = 0; i < 7; i++) {
      const d = addDays(mondayOf(date), i)
      c[d] = bookingsOnDay(visible, d).length
    }
    return c
  }, [visible, date])

  const hours = setup ? setup.openingHours[dayKey(date)] : { open: "10:00", close: "18:00" }
  const todayCount = bookingsOnDay(visible, date).length

  // Phone list: that day's baths and hotel check-ins/outs, optionally for one staff member
  const phoneList = bookingsOnDay(visible, date)
    .filter((b) => phoneStaff === "all" || b.kind === "hotel" || (b.staff_id ?? "none") === phoneStaff)
    .sort((a, b) => {
      const ta = a.kind === "bath" ? a.start_at : hotelEvent(a, date).kind === "in" ? a.start_at : a.end_at
      const tb = b.kind === "bath" ? b.start_at : hotelEvent(b, date).kind === "in" ? b.start_at : b.end_at
      return ta.localeCompare(tb)
    })

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Bookings"
        subtitle={`${formatDay(toIso(date, "12:00"))} · ${todayCount} booking${todayCount === 1 ? "" : "s"}`}
        showNewBooking
        actions={
          date !== today ? (
            <Button variant="secondary" onClick={() => setDate(today)}>
              Today
            </Button>
          ) : null
        }
      />

      <WeekStrip selected={date} today={today} onSelect={setDate} counts={counts} />

      {loadError ? (
        <p className="rounded-lg bg-danger-soft px-3.5 py-3 text-[13px] text-danger">
          Could not load bookings. Check the internet connection and reload.
          <span className="mt-1 block text-[12px] opacity-80">Details: {loadError}</span>
        </p>
      ) : null}

      {/* iPad */}
      <div className="hidden flex-col gap-4 md:flex">
        <div className="flex items-center justify-between gap-4">
          <SegmentedControl
            label="Calendar view"
            className="w-72"
            value={view}
            onChange={setView}
            options={[
              { value: "day", label: "Day" },
              { value: "week", label: "Week" },
              { value: "month", label: "Month" },
            ]}
          />
          <label className="flex min-h-11 items-center gap-3 text-[14px] font-semibold">
            Show cancelled
            <Switch checked={showCancelled} onCheckedChange={setShowCancelled} />
          </label>
        </div>

        {!setup || !bookings ? (
          <p className="text-[14px] text-muted-foreground">Loading…</p>
        ) : view === "day" ? (
          <>
            <HotelDayStrip stays={dayStays} date={date} onOpen={setDetails} />
            {hours.closed ? (
              <p className="rounded-xl border border-border bg-card p-6 text-[14px] text-muted-foreground">The shop is closed on this day.</p>
            ) : (
              <DayView
                bookings={dayBaths}
                staff={setup.staff}
                open={hours.open}
                close={hours.close}
                nowMinutes={date === today ? nowMin : null}
                onOpen={setDetails}
              />
            )}
          </>
        ) : view === "week" ? (
          <WeekView
            bookings={visible}
            date={date}
            today={today}
            onOpen={setDetails}
            onPickDay={(d) => {
              setDate(d)
              setView("day")
            }}
          />
        ) : (
          <MonthView
            bookings={visible}
            date={date}
            today={today}
            onPickDay={(d) => {
              setDate(d)
              setView("day")
            }}
          />
        )}
      </div>

      {/* Phone */}
      <div className="flex flex-col gap-3 md:hidden">
        {setup && setup.staff.length > 0 ? (
          <SegmentedControl
            label="Staff"
            value={phoneStaff}
            onChange={setPhoneStaff}
            options={[
              { value: "all", label: "All" },
              ...setup.staff.map((s) => ({ value: s.id, label: s.name })),
              { value: "none", label: "Unassigned" },
            ]}
          />
        ) : null}
        <label className="flex min-h-11 items-center justify-between text-[14px] font-semibold">
          Show cancelled
          <Switch checked={showCancelled} onCheckedChange={setShowCancelled} />
        </label>
        {!bookings ? (
          <p className="text-[14px] text-muted-foreground">Loading…</p>
        ) : phoneList.length === 0 ? (
          <EmptyNote className="rounded-xl border border-border bg-card p-5">No bookings on this day.</EmptyNote>
        ) : (
          phoneList.map((b) => (
            <div key={b.id} className="flex items-stretch gap-3">
              <span className="w-12 shrink-0 pt-2 text-[13px] font-semibold text-muted-foreground tabular-nums">
                {b.kind === "bath" ? klTimeLabel(b.start_at) : hotelEvent(b, date).label.split(" ")[0]}
              </span>
              <BookingCard booking={b} onOpen={setDetails} showStaff={b.kind === "bath"} />
            </div>
          ))
        )}
      </div>

      <BookingDetailsDialog
        booking={details}
        onClose={() => setDetails(null)}
        onChanged={load}
        onEdit={(b) => {
          setDetails(null)
          setEditing(b)
          setNewOpen(true)
        }}
      />

      {setup ? (
        <NewBookingDialog
          open={dialogOpen}
          onOpenChange={(o) => !o && closeDialog()}
          setup={setup}
          editing={wantsNew ? null : editing}
          initialPetId={wantsNew ? wantsPet : null}
          initialDate={date}
          onSaved={({ date: savedDate }) => {
            closeDialog()
            setDate(savedDate)
            setView((v) => (v === "month" ? "day" : v))
            load()
          }}
        />
      ) : null}
    </div>
  )
}

function klTimeLabel(iso: string) {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kuala_Lumpur",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date(iso))
}
