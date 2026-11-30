"use client"

import { useEffect, useMemo, useState } from "react"

import { BookingDetailsDialog } from "@/components/bookings/booking-details-dialog"
import { NewBookingDialog } from "@/components/bookings/new-booking/new-booking-dialog"
import { StatCard } from "@/components/common/stat-card"
import { StockNotice } from "@/components/home/stock-notice"
import { RemindersCard } from "@/components/home/reminders-card"
import { RoomTiles } from "@/components/home/room-tiles"
import { TodayList } from "@/components/home/today-list"
import { PageHeader } from "@/components/layout/page-header"
import { useStaff } from "@/components/staff/staff-provider"
import {
  getBookingSetup,
  listBookings,
  type Booking,
  type BookingSetup,
} from "@/lib/bookings"
import { formatDay } from "@/lib/format"
import { greeting, roomOccupants, todaysBookings } from "@/lib/home"
import { hotelStats } from "@/lib/hotel"
import { addDays, klDate, klMinutes, toIso } from "@/lib/time"

/** Home: greeting, 4 stat cards, today's bookings and the hotel rooms at a glance. */
export function HomeScreen() {
  const { staff, isOwner } = useStaff()
  const [now, setNow] = useState(() => new Date())
  const today = klDate(now)

  const [setup, setSetup] = useState<BookingSetup | null>(null)
  const [bookings, setBookings] = useState<Booking[] | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [details, setDetails] = useState<Booking | null>(null)
  const [editing, setEditing] = useState<Booking | null>(null)
  const [version, setVersion] = useState(0)

  // Keep "now" fresh (room tiles change at check-in / check-out times)
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60_000)
    return () => clearInterval(timer)
  }, [])

  useEffect(() => {
    getBookingSetup()
      .then(setSetup)
      .catch((e: { message?: string }) => setLoadError(e?.message ?? "unknown error"))
  }, [])

  useEffect(() => {
    let cancelled = false
    const from = toIso(today, "00:00")
    const to = toIso(addDays(today, 2), "00:00")
    listBookings(from, to)
      .then((rows) => {
        if (cancelled) return
        setBookings(rows)
        setLoadError(null)
      })
      .catch((e: { message?: string }) => !cancelled && setLoadError(e?.message ?? "unknown error"))
    return () => {
      cancelled = true
    }
  }, [today, version])

  const todayList = useMemo(() => (bookings ? todaysBookings(bookings, today) : null), [bookings, today])
  const stays = useMemo(() => (bookings ?? []).filter((b) => b.kind === "hotel"), [bookings])
  const stats = setup && bookings ? hotelStats(setup.rooms.map((r) => r.id), stays, today) : null
  const occupants = useMemo(
    () => (setup ? roomOccupants(setup.rooms.map((r) => r.id), stays, today, now) : new Map<string, Booking>()),
    [setup, stays, today, now]
  )

  const count = todayList?.length ?? null
  // Tomorrow's bookings that want a reminder (bath start / hotel check-in tomorrow)
  const tomorrow = addDays(today, 1)
  const reminders = useMemo(
    () =>
      (bookings ?? [])
        .filter((b) => b.whatsapp_reminder && ["pending", "confirmed"].includes(b.status) && klDate(b.start_at) === tomorrow)
        .sort((a, b) => a.start_at.localeCompare(b.start_at)),
    [bookings, tomorrow]
  )
  // Reminders sent today (by hand, from Home or booking details)
  const remindersSent = bookings ? bookings.filter((b) => b.reminder_sent_at && klDate(b.reminder_sent_at) === today).length : null
  const hello = `${greeting(Math.floor(klMinutes(now) / 60))}, ${staff.name}! 🐾`
  const reload = () => setVersion((v) => v + 1)

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title={hello}
        subtitle={`${formatDay(now)}${count == null ? "" : ` · ${count} booking${count === 1 ? "" : "s"} today`}`}
        showNewBooking
        showPhoneSettings
      />

      {loadError ? (
        <p className="rounded-lg bg-danger-soft px-3.5 py-3 text-[13px] text-danger">
          Could not load today&apos;s information. Check the internet connection and reload.
          <span className="mt-1 block text-[12px] opacity-80">Details: {loadError}</span>
        </p>
      ) : null}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatCard label="Bookings today" value={count ?? "–"} dotClass="bg-tag-lavender-strong" fillClass="bg-tag-lavender" />
        <StatCard label="Staying tonight" value={stats?.stayingTonight ?? "–"} dotClass="bg-tag-peach-strong" fillClass="bg-tag-peach" />
        <StatCard label="Check-outs today" value={stats?.checkoutsToday ?? "–"} dotClass="bg-tag-yellow-strong" fillClass="bg-tag-yellow" />
        <StatCard label="WhatsApp reminders sent" value={remindersSent ?? "–"} dotClass="bg-tag-pink-strong" fillClass="bg-tag-pink" />
      </div>

      {isOwner ? <StockNotice today={today} /> : null}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] md:items-start">
        <div className="flex min-w-0 flex-col gap-4">
          <TodayList bookings={todayList} today={today} onOpen={setDetails} />
          <RemindersCard bookings={reminders} onSent={reload} />
        </div>
        <RoomTiles rooms={setup?.rooms ?? null} occupants={occupants} onOpen={setDetails} />
      </div>

      <BookingDetailsDialog
        booking={details}
        onClose={() => setDetails(null)}
        onChanged={reload}
        onEdit={(b) => {
          setDetails(null)
          setEditing(b)
        }}
      />
      {setup ? (
        <NewBookingDialog
          open={Boolean(editing)}
          onOpenChange={(o) => !o && setEditing(null)}
          setup={setup}
          editing={editing}
          onSaved={() => {
            setEditing(null)
            reload()
          }}
        />
      ) : null}
    </div>
  )
}
