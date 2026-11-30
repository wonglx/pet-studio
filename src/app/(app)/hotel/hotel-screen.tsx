"use client"

import { ChevronLeft, ChevronRight, LogIn, LogOut } from "lucide-react"
import { EmptyNote } from "@/components/common/empty-note"
import { useEffect, useMemo, useState } from "react"

import { BookingDetailsDialog } from "@/components/bookings/booking-details-dialog"
import { cn } from "@/lib/utils"
import { NewBookingDialog } from "@/components/bookings/new-booking/new-booking-dialog"
import { StatCard } from "@/components/common/stat-card"
import { RoomTimeline, TimelineLegend } from "@/components/hotel/room-timeline"
import { NewBookingButton } from "@/components/layout/new-booking-button"
import { PageHeader } from "@/components/layout/page-header"
import { PetAvatar } from "@/components/pets/pet-avatar"
import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"
import { getBookingSetup, listBookings, type Booking, type BookingSetup, type RoomRow } from "@/lib/bookings"
import { formatTime } from "@/lib/format"
import { hotelStats } from "@/lib/hotel"
import { addDays, dayLabel, klDate, mondayOf, toIso } from "@/lib/time"

/** Dates to load: the shown week, plus today and tonight (for the stats). */
function loadRange(monday: string, today: string): [string, string] {
  const thisMonday = mondayOf(today)
  const from = monday < thisMonday ? monday : thisMonday
  // 14 days: the phone timeline shows two weeks
  const to = addDays(monday, 14) > addDays(today, 2) ? addDays(monday, 14) : addDays(today, 2)
  return [from, to]
}

/** Pet Hotel: stats, room timeline for a week, and (phone) today's check-ins & outs. */
export function HotelScreen() {
  const [now, setNow] = useState(() => new Date())
  const today = klDate(now)
  const [monday, setMonday] = useState(() => mondayOf(klDate()))
  const [showCancelled, setShowCancelled] = useState(false)

  const [setup, setSetup] = useState<BookingSetup | null>(null)
  const [bookings, setBookings] = useState<Booking[] | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)

  const [details, setDetails] = useState<Booking | null>(null)
  const [dialog, setDialog] = useState<{ editing?: Booking; room?: RoomRow; date?: string } | null>(null)

  // The now-line moves live
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30_000)
    return () => clearInterval(timer)
  }, [])

  useEffect(() => {
    getBookingSetup()
      .then(setSetup)
      .catch((e: { message?: string }) => setLoadError(e?.message ?? "unknown error"))
  }, [])

  const thisMonday = mondayOf(today)
  const [from, to] = loadRange(monday, today)
  // Reload after a booking is saved / cancelled (bumps the counter)
  const [reloads, setReloads] = useState(0)
  const load = () => setReloads((n) => n + 1)
  useEffect(() => {
    let cancelled = false
    listBookings(toIso(from, "00:00"), toIso(to, "00:00"))
      .then((rows) => {
        if (cancelled) return
        setBookings(rows.filter((b) => b.kind === "hotel"))
        setLoadError(null)
      })
      .catch((e: { message?: string }) => !cancelled && setLoadError(e?.message ?? "unknown error"))
    return () => {
      cancelled = true
    }
  }, [from, to, reloads])

  const stays = useMemo(
    () => (bookings ?? []).filter((b) => showCancelled || b.status !== "cancelled"),
    [bookings, showCancelled]
  )
  const stats = setup && bookings ? hotelStats(setup.rooms.map((r) => r.id), bookings, today) : null

  // Phone: today's check-ins and check-outs
  const todayMoves = (bookings ?? [])
    .filter((b) => b.status !== "cancelled")
    .flatMap((b) => [
      ...(klDate(b.start_at) === today ? [{ b, kind: "in" as const, at: b.start_at }] : []),
      ...(klDate(b.end_at) === today ? [{ b, kind: "out" as const, at: b.end_at }] : []),
    ])
    .sort((x, y) => x.at.localeCompare(y.at))

  const first = dayLabel(monday)
  const last = dayLabel(addDays(monday, 6))
  const lastPhone = dayLabel(addDays(monday, 13))
  const timelineProps = {
    rooms: setup?.rooms ?? [],
    stays,
    monday,
    today,
    now,
    onOpen: setDetails,
    onEmpty: (room: RoomRow, date: string) => setDialog({ room, date }),
    onSwipe: (dir: -1 | 1) => setMonday((m) => addDays(m, dir * 7)),
  }

  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Pet Hotel" actions={<NewBookingButton onClick={() => setDialog({})} />} />

      {loadError ? (
        <p className="rounded-lg bg-danger-soft px-3.5 py-3 text-[13px] text-danger">
          Could not load the pet hotel. Check the internet connection and reload.
          <span className="mt-1 block text-[12px] opacity-80">Details: {loadError}</span>
        </p>
      ) : null}

      {/* Stats: 4 cards on iPad, one compact row on phone */}
      <div className="grid grid-cols-3 gap-2 md:hidden">
        {[
          { label: "Staying", value: stats?.stayingTonight, fill: "bg-tag-peach", dot: "bg-tag-peach-strong" },
          { label: "Leaving", value: stats?.checkoutsToday, fill: "bg-tag-yellow", dot: "bg-tag-yellow-strong" },
          { label: "Empty", value: stats?.empty, fill: "bg-tag-pink", dot: "bg-tag-pink-strong" },
        ].map((x) => (
          <div key={x.label} className={cn("flex items-center gap-2 rounded-xl px-3 py-2.5", x.fill)}>
            <span className="text-[22px] leading-none font-bold tabular-nums">{x.value ?? "–"}</span>
            <span className="flex min-w-0 items-center gap-1.5 text-[12px] leading-tight font-semibold">
              <span className={cn("size-1.5 shrink-0 rounded-full", x.dot)} />
              <span className="truncate">{x.label}</span>
            </span>
          </div>
        ))}
      </div>
      <div className="grid grid-cols-4 gap-3 max-md:hidden">
        <StatCard label="Rooms" value={stats?.rooms ?? "–"} dotClass="bg-tag-lavender-strong" fillClass="bg-tag-lavender" />
        <StatCard label="Staying tonight" value={stats?.stayingTonight ?? "–"} dotClass="bg-tag-peach-strong" fillClass="bg-tag-peach" />
        <StatCard label="Check-outs today" value={stats?.checkoutsToday ?? "–"} dotClass="bg-tag-yellow-strong" fillClass="bg-tag-yellow" />
        <StatCard label="Empty" value={stats?.empty ?? "–"} dotClass="bg-tag-pink-strong" fillClass="bg-tag-pink" />
      </div>

      {/* Week navigation */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="icon" aria-label="Previous week" onClick={() => setMonday(addDays(monday, -7))}>
            <ChevronLeft className="size-5" />
          </Button>
          <span className="min-w-[150px] text-center text-[15px] font-semibold">
            {first.day} {first.month} –{" "}
            <span className="md:hidden">
              {lastPhone.day} {lastPhone.month}
            </span>
            <span className="max-md:hidden">
              {last.day} {last.month}
            </span>
          </span>
          <Button variant="ghost" size="icon" aria-label="Next week" onClick={() => setMonday(addDays(monday, 7))}>
            <ChevronRight className="size-5" />
          </Button>
          {monday !== thisMonday ? (
            <Button variant="secondary" onClick={() => setMonday(thisMonday)}>
              This week
            </Button>
          ) : null}
        </div>
        <label className="flex min-h-11 items-center gap-3 text-[14px] font-semibold max-md:hidden">
          Show cancelled
          <Switch checked={showCancelled} onCheckedChange={setShowCancelled} />
        </label>
      </div>

      {!setup || !bookings ? (
        <p className="text-[14px] text-muted-foreground">Loading…</p>
      ) : (
        <>
          <div className="max-md:hidden">
            <RoomTimeline {...timelineProps} />
          </div>
          <div className="md:hidden">
            <RoomTimeline {...timelineProps} compact />
          </div>
          <TimelineLegend />

          {/* Phone: today's check-ins & outs */}
          <section className="rounded-xl border border-border bg-card md:hidden">
            <h2 className="section-label px-4 pt-4 pb-2">Today&apos;s check-ins &amp; outs</h2>
            {todayMoves.length === 0 ? (
              <EmptyNote className="px-4 pb-4">Nothing today.</EmptyNote>
            ) : (
              <ul>
                {todayMoves.map(({ b, kind, at }) => (
                  <li key={`${b.id}-${kind}`}>
                    <button
                      type="button"
                      onClick={() => setDetails(b)}
                      className="flex min-h-[56px] w-full items-center gap-3 border-t border-line-soft px-4 py-2 text-left"
                    >
                      <PetAvatar name={b.pet.name} icon={b.pet.avatar_icon} color={b.pet.avatar_color} size={38} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[15px] font-semibold">{b.pet.name}</span>
                        <span className="block text-[13px] text-muted-foreground">Room {b.room?.code}</span>
                      </span>
                      <span className="flex items-center gap-1.5 text-[13px] font-semibold">
                        {kind === "in" ? <LogIn className="size-4 text-primary" /> : <LogOut className="size-4 text-warn" />}
                        {kind === "in" ? "In" : "Out"} {formatTime(at)}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}

      <BookingDetailsDialog
        booking={details}
        onClose={() => setDetails(null)}
        onChanged={load}
        onEdit={(b) => {
          setDetails(null)
          setDialog({ editing: b })
        }}
      />

      {setup ? (
        <NewBookingDialog
          open={Boolean(dialog)}
          onOpenChange={(o) => !o && setDialog(null)}
          setup={setup}
          editing={dialog?.editing ?? null}
          initialKind="hotel"
          initialRoomId={dialog?.room?.id ?? null}
          initialDate={dialog?.date ?? today}
          onSaved={({ date }) => {
            setDialog(null)
            setMonday(mondayOf(date))
            load()
          }}
        />
      ) : null}
    </div>
  )
}
