"use client"

import { AlertTriangle, Check } from "lucide-react"
import { useCallback, useEffect, useMemo, useState } from "react"

import { FormError } from "@/components/common/field"
import { SegmentedControl } from "@/components/common/segmented-control"
import { TimeSelect } from "@/components/common/time-select"
import { MiniCalendar } from "@/components/bookings/new-booking/mini-calendar"
import { PetPicker } from "@/components/bookings/new-booking/pet-picker"
import { CustomerFormDialog } from "@/components/customers/customer-form-dialog"
import { PetAvatar } from "@/components/pets/pet-avatar"
import { PetFormDialog } from "@/components/pets/pet-form-dialog"
import { useStaff } from "@/components/staff/staff-provider"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import {
  bathsFor,
  bookingErrorMessage,
  createBooking,
  listPickPets,
  listRecentPetIds,
  listRoomStays,
  updateBooking,
  type Booking,
  type BookingInput,
  type BookingSetup,
  type PickPet,
} from "@/lib/bookings"
import type { Customer } from "@/lib/customers"
import { formatDay, formatMoney } from "@/lib/format"
import { SIZE_LABEL } from "@/lib/pets"
import { formatPhone } from "@/lib/phone"
import { TAG_COLORS, TAG_LABEL, TAG_STRONG_BG, type TagColor } from "@/lib/tag-colors"
import {
  addDays,
  dayKey,
  hhmm,
  hotelNights,
  klDate,
  klMinutes,
  klTime,
  minutes,
  shortDate,
  timeSlots,
  toIso,
} from "@/lib/time"
import { cn } from "@/lib/utils"

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  setup: BookingSetup
  /** Edit this booking; leave empty for a new one */
  editing?: Booking | null
  initialPetId?: string | null
  initialDate?: string
  /** Open on Hotel with this room chosen (e.g. tapping an empty room) */
  initialKind?: "bath" | "hotel"
  initialRoomId?: string | null
  onSaved: (info: { id: string; date: string }) => void
}

/** The New Booking window (also used to edit a booking). */
export function NewBookingDialog(props: Props) {
  return (
    <Dialog open={props.open} onOpenChange={props.onOpenChange}>
      <DialogContent
        className={cn(
          "flex flex-col gap-0 p-0",
          "h-dvh max-h-dvh w-screen max-w-none rounded-none max-md:overflow-y-auto",
          "md:h-[min(90dvh,860px)] md:w-[calc(100vw-48px)] md:max-w-[1180px] md:overflow-hidden md:rounded-xl sm:max-w-none"
        )}
      >
        {props.open ? <BookingForm key={props.editing?.id ?? "new"} {...props} /> : null}
      </DialogContent>
    </Dialog>
  )
}

function StepTitle({ n, children }: { n?: string; children: React.ReactNode }) {
  return (
    <h3 className="mb-2.5 text-[15px] font-bold">
      {n ? <span className="mr-1.5 text-primary">{n}</span> : null}
      {children}
    </h3>
  )
}

function BookingForm({ setup, editing, initialPetId, initialDate, initialKind, initialRoomId, onSaved }: Props) {
  const { staff: me } = useStaff()
  const today = klDate()
  const startDate = editing ? klDate(editing.start_at) : initialDate && initialDate > today ? initialDate : today

  // ---- What staff choose -------------------------------------------------
  const [petId, setPetId] = useState<string | null>(editing?.pet.id ?? initialPetId ?? null)
  const [kind, setKind] = useState<"bath" | "hotel">(editing?.kind ?? initialKind ?? "bath")
  const [staffId, setStaffId] = useState<string | null>(editing ? editing.staff_id : me.id)
  const [roomId, setRoomId] = useState<string | null>(editing?.room_id ?? initialRoomId ?? null)
  const [bathDate, setBathDate] = useState(startDate)
  const [bathTime, setBathTime] = useState<string | null>(editing?.kind === "bath" ? klTime(editing.start_at) : null)
  const [bathPick, setBathPick] = useState<string | null>(editing?.bath_service_id ?? null)
  const [inDate, setInDate] = useState(startDate)
  const [outDate, setOutDate] = useState(editing?.kind === "hotel" ? klDate(editing.end_at) : addDays(startDate, 1))
  const [inTime, setInTime] = useState(editing?.kind === "hotel" ? klTime(editing.start_at) : setup.hotelTimes.check_in)
  const [outTime, setOutTime] = useState(editing?.kind === "hotel" ? klTime(editing.end_at) : setup.hotelTimes.check_out)
  const [chargeLate, setChargeLate] = useState(true)
  const [addonIds, setAddonIds] = useState<string[]>(editing?.booking_addons.map((a) => a.service.id) ?? [])
  const [tagColor, setTagColor] = useState<TagColor | null>(editing?.tag_color ?? null)
  const [whatsapp, setWhatsapp] = useState(editing?.whatsapp_reminder ?? true)
  const [notes, setNotes] = useState(editing?.notes ?? "")
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [phonePicking, setPhonePicking] = useState(!petId)

  // ---- Data ----------------------------------------------------------------
  const [pets, setPets] = useState<PickPet[] | null>(null)
  const [recentIds, setRecentIds] = useState<string[]>([])
  const [stays, setStays] = useState<{ id: string; room_id: string; start_at: string; end_at: string }[]>([])
  const [newCustomerOpen, setNewCustomerOpen] = useState(false)
  const [newPetOwner, setNewPetOwner] = useState<Customer | null>(null)

  const loadPets = useCallback(() => {
    return listPickPets()
      .then(setPets)
      .catch(() => setPets([]))
  }, [])

  useEffect(() => {
    loadPets()
    listRecentPetIds()
      .then(setRecentIds)
      .catch(() => {})
  }, [loadPets])

  useEffect(() => {
    if (kind !== "hotel") return
    let cancelled = false
    listRoomStays(toIso(addDays(inDate, -1), "00:00"), toIso(addDays(outDate, 15), "00:00"))
      .then((rows) => !cancelled && setStays(rows))
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [kind, inDate, outDate])

  const pet = pets?.find((p) => p.id === petId) ?? null
  const shownTag: TagColor = tagColor ?? pet?.tag_color ?? pet?.avatar_color ?? "sky"

  // ---- Bath ------------------------------------------------------------------
  const baths = useMemo(() => {
    if (!pet) return []
    const list = bathsFor(setup.services, pet.size)
    // Editing a booking whose bath is now switched off: keep it as a choice
    const old = editing?.bath
    if (old && editing?.pet.id === pet.id && !list.some((b) => b.id === old.id)) {
      list.push({ id: old.id, kind: "bath", name: old.name, size: pet.size, price: Number(editing.base_price), duration_min: old.duration_min })
    }
    return list
  }, [pet, setup.services, editing])
  const bath = baths.find((b) => b.id === bathPick) ?? baths[0] ?? null
  const duration = bath?.duration_min ?? 60
  const hours = setup.openingHours[dayKey(bathDate)]
  const slots = hours.closed ? [] : timeSlots(hours.open, hours.close, duration)
  const nowMin = klMinutes(new Date())

  // ---- Hotel -------------------------------------------------------------------
  const { nights, late } = hotelNights(inDate, outDate, outTime, setup.hotelTimes.check_out)
  const chargedNights = late && !chargeLate ? Math.max(nights - 1, 1) : nights
  const hotelStart = toIso(inDate, inTime)
  const hotelEnd = toIso(outDate, outTime)
  const room = setup.rooms.find((r) => r.id === roomId) ?? null

  const roomInfo = useMemo(() => {
    const others = stays.filter((s) => s.id !== editing?.id)
    return new Map(
      setup.rooms.map((r) => {
        const mine = others.filter((s) => s.room_id === r.id)
        const full = mine.some((s) => s.start_at < hotelEnd && s.end_at > hotelStart)
        const next = mine
          .filter((s) => s.start_at >= hotelEnd)
          .sort((a, b) => a.start_at.localeCompare(b.start_at))[0]
        return [r.id, { full, nextFrom: next ? klDate(next.start_at) : null }]
      })
    )
  }, [stays, setup.rooms, hotelStart, hotelEnd, editing?.id])

  // ---- Price -------------------------------------------------------------------
  const addons = setup.services.filter((s) => s.kind === "addon")
  const chosenAddons = addons.filter((a) => addonIds.includes(a.id))
  const basePrice = kind === "bath" ? Number(bath?.price ?? 0) : Number(room?.room_type.price_per_night ?? 0) * chargedNights
  const total = basePrice + chosenAddons.reduce((s, a) => s + Number(a.price), 0)

  // ---- Checks before saving ----------------------------------------------------
  let problem: string | null = null
  if (!pet) problem = "Choose a pet."
  else if (kind === "bath" && !bath) problem = `There is no bath price for ${SIZE_LABEL[pet.size].toLowerCase()} pets. Add one in Settings › Services & Prices.`
  else if (kind === "bath" && !bathTime) problem = "Choose a start time."
  else if (kind === "hotel" && !room) problem = "Choose a room."
  else if (kind === "hotel" && hotelEnd <= hotelStart) problem = "Check-out must be after check-in."
  else if (kind === "hotel" && roomId && roomInfo.get(roomId)?.full) problem = `Room ${room?.code} is full for these dates.`

  async function save() {
    if (problem || !pet) {
      setError(problem)
      return
    }
    const input: BookingInput = {
      pet_id: pet.id,
      kind,
      staff_id: staffId,
      room_id: kind === "hotel" ? roomId : null,
      start_at: kind === "bath" ? toIso(bathDate, bathTime!) : hotelStart,
      end_at: kind === "bath" ? toIso(bathDate, hhmm(minutes(bathTime!) + duration)) : hotelEnd,
      nights: kind === "hotel" ? chargedNights : null,
      addon_ids: addonIds,
      tag_color: shownTag,
      notes,
      whatsapp_reminder: whatsapp,
      bath_service_id: kind === "bath" ? (bath?.id ?? null) : null,
    }
    setBusy(true)
    setError(null)
    try {
      const id = editing ? (await updateBooking(editing.id, input), editing.id) : await createBooking(input)
      onSaved({ id, date: kind === "bath" ? bathDate : inDate })
    } catch (err) {
      setError(bookingErrorMessage(err as { code?: string; message?: string }))
      setBusy(false)
    }
  }

  function choosePet(p: PickPet) {
    setPetId(p.id)
    setPhonePicking(false)
    setError(null)
  }

  // ---- Layout ---------------------------------------------------------------------
  return (
    <>
      <div className="flex flex-col md:grid md:h-full md:min-h-0 md:grid-cols-[300px_minmax(0,1fr)_330px]">
        {/* ① Choose pet */}
        <section className="flex flex-col border-border p-5 md:min-h-0 md:border-r">
          <DialogTitle className="mb-4">{editing ? "Edit booking" : "New Booking"}</DialogTitle>
          <DialogDescription className="sr-only">Choose a pet, the service, dates and add-ons, then confirm.</DialogDescription>
          <StepTitle n="①">Choose pet</StepTitle>
          {pet && !phonePicking ? (
            <div className="flex items-center gap-3 rounded-xl border border-border p-3 md:hidden">
              <PetAvatar name={pet.name} icon={pet.avatar_icon} color={pet.avatar_color} size={44} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[15px] font-semibold">{pet.name}</p>
                <p className="truncate text-[12px] text-muted-foreground">{pet.customer.name}</p>
              </div>
              <Button variant="ghost" className="text-primary" onClick={() => setPhonePicking(true)}>
                Change
              </Button>
            </div>
          ) : null}
          <div className={cn("flex min-h-0 flex-1 flex-col max-md:h-[420px]", pet && !phonePicking && "max-md:hidden")}>
            <PetPicker
              pets={pets}
              recentIds={recentIds}
              selectedId={petId}
              onSelect={choosePet}
              onAddNew={() => setNewCustomerOpen(true)}
            />
          </div>
        </section>

        {/* ② – ④ Service, room, dates, add-ons, colour */}
        <section className="flex flex-col gap-6 border-t border-border p-5 md:min-h-0 md:overflow-y-auto md:border-t-0">
          <div>
            <StepTitle n="②">Service</StepTitle>
            <SegmentedControl
              label="Service"
              value={kind}
              onChange={(v) => {
                setKind(v)
                setError(null)
              }}
              options={[
                { value: "bath", label: "Bath" },
                { value: "hotel", label: "Hotel" },
              ]}
            />
          </div>

          {kind === "bath" && baths.length > 1 ? (
            <div>
              <StepTitle n="③">Which bath</StepTitle>
              <div role="radiogroup" aria-label="Which bath" className="grid grid-cols-2 gap-2">
                {baths.map((b) => {
                  const on = b.id === bath?.id
                  return (
                    <button
                      key={b.id}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      onClick={() => {
                        setBathPick(b.id)
                        setBathTime(null)
                      }}
                      className={cn(
                        "flex min-h-[54px] flex-col items-start justify-center rounded-lg border-2 px-3 py-1.5 text-left",
                        on ? "border-primary bg-accent" : "border-border bg-card"
                      )}
                    >
                      <span className="text-[14px] font-semibold leading-5">{b.name}</span>
                      <span className="text-[12px] text-muted-foreground">
                        {formatMoney(b.price)} · {b.duration_min ?? 60} min
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>
          ) : null}

          {kind === "hotel" ? (
            <div>
              <StepTitle n="③">Room</StepTitle>
              <div role="radiogroup" aria-label="Room" className="grid grid-cols-4 gap-2">
                {setup.rooms.map((r) => {
                  const info = roomInfo.get(r.id)
                  const full = Boolean(info?.full)
                  const selected = r.id === roomId
                  return (
                    <button
                      key={r.id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      aria-label={`Room ${r.code}${full ? ", full" : ""}`}
                      disabled={full}
                      onClick={() => setRoomId(r.id)}
                      className={cn(
                        "flex min-h-[76px] flex-col items-start justify-between rounded-xl border-2 p-2.5 text-left transition-colors",
                        selected ? "border-primary bg-accent" : "border-border bg-card",
                        full && "bg-muted opacity-60"
                      )}
                    >
                      <span className="text-[17px] font-bold">{r.code}</span>
                      <span className="text-[11px] text-muted-foreground">{SIZE_LABEL[r.room_type.code]}</span>
                      <span className="flex items-center gap-1 text-[12px] font-semibold">
                        {full ? (
                          <span className="text-muted-foreground">Full</span>
                        ) : info?.nextFrom ? (
                          <span className="text-warn">Booked from {shortDate(info.nextFrom)}</span>
                        ) : (
                          <>
                            <span className="size-2 rounded-full bg-success" />
                            <span className="text-[#1E7A4C]">Free</span>
                          </>
                        )}
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>
          ) : null}

          <div>
            <StepTitle n={kind === "hotel" || baths.length > 1 ? "④" : "③"}>{kind === "hotel" ? "Dates" : "Date & time"}</StepTitle>
            {kind === "hotel" ? (
              <div className="flex flex-col gap-3">
                <MiniCalendar
                  mode="range"
                  start={inDate}
                  end={outDate}
                  minDate={editing ? addDays(today, -30) : today}
                  onChange={(s, e) => {
                    setInDate(s)
                    setOutDate(e ?? addDays(s, 1))
                  }}
                />
                <div className="grid grid-cols-2 gap-3">
                  <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
                    Check-in · {formatDay(toIso(inDate, "12:00"))}
                    <TimeSelect aria-label="Check-in time" value={inTime} onChange={setInTime} />
                  </label>
                  <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
                    Check-out · {formatDay(toIso(outDate, "12:00"))}
                    <TimeSelect aria-label="Check-out time" value={outTime} onChange={setOutTime} />
                  </label>
                </div>
                <p className="text-[14px] font-semibold">
                  {chargedNights} night{chargedNights > 1 ? "s" : ""}
                </p>
                {late ? (
                  <div className="flex flex-col gap-2 rounded-lg bg-warn-soft px-3.5 py-2.5 text-[13px] text-warn">
                    <span className="flex items-center gap-1.5 font-semibold">
                      <AlertTriangle className="size-4" /> Check-out after {setup.hotelTimes.check_out} adds 1 night.
                    </span>
                    <label className="flex min-h-11 items-center justify-between gap-3 text-foreground">
                      Charge the extra night
                      <Switch checked={chargeLate} onCheckedChange={setChargeLate} />
                    </label>
                  </div>
                ) : null}
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                <MiniCalendar
                  mode="single"
                  start={bathDate}
                  minDate={editing ? addDays(today, -30) : today}
                  onChange={(d) => {
                    setBathDate(d)
                    setBathTime(null)
                  }}
                />
                <p className="text-[13px] text-muted-foreground">
                  {pet ? (bath ? `${bath.name} takes ${duration} min.` : `No bath price for ${SIZE_LABEL[pet.size].toLowerCase()} pets yet.`) : "Choose a pet to see how long the bath takes."}
                </p>
                {slots.length === 0 ? (
                  <p className="text-[14px] text-muted-foreground">The shop is closed on this day.</p>
                ) : (
                  <div role="radiogroup" aria-label="Start time" className="grid grid-cols-4 gap-2 lg:grid-cols-5">
                    {slots.map((t) => {
                      const past = bathDate === today && minutes(t) < nowMin && t !== bathTime
                      return (
                        <button
                          key={t}
                          type="button"
                          role="radio"
                          aria-checked={bathTime === t}
                          disabled={past}
                          onClick={() => setBathTime(t)}
                          className={cn(
                            "h-11 rounded-lg border text-[14px] font-semibold tabular-nums transition-colors disabled:opacity-40",
                            bathTime === t ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card"
                          )}
                        >
                          {t}
                        </button>
                      )
                    })}
                  </div>
                )}
                <div>
                  <p className="mb-2 text-[13px] font-semibold">Staff</p>
                  <div role="radiogroup" aria-label="Staff" className="flex flex-wrap gap-2">
                    {[...setup.staff.map((s) => ({ id: s.id as string | null, name: s.name })), { id: null, name: "Unassigned" }].map((s) => (
                      <button
                        key={s.id ?? "none"}
                        type="button"
                        role="radio"
                        aria-checked={staffId === s.id}
                        onClick={() => setStaffId(s.id)}
                        className={cn(
                          "h-11 rounded-full border px-4 text-[14px] font-semibold",
                          staffId === s.id ? "border-transparent bg-accent text-accent-foreground" : "border-border bg-card"
                        )}
                      >
                        {s.name}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>

          <div>
            <StepTitle>Add-ons</StepTitle>
            <div className="flex flex-wrap gap-2">
              {addons.map((a) => {
                const on = addonIds.includes(a.id)
                return (
                  <button
                    key={a.id}
                    type="button"
                    aria-pressed={on}
                    onClick={() => setAddonIds((ids) => (on ? ids.filter((x) => x !== a.id) : [...ids, a.id]))}
                    className={cn(
                      "flex h-11 items-center gap-1.5 rounded-full border px-4 text-[14px] font-semibold transition-colors",
                      on ? "border-transparent bg-accent text-accent-foreground" : "border-border bg-card"
                    )}
                  >
                    {on ? <Check className="size-4" strokeWidth={2.5} /> : null}
                    {a.name}
                    <span className={cn("font-normal", on ? "text-accent-foreground" : "text-muted-foreground")}>
                      {formatMoney(a.price)}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>

          <div>
            <StepTitle>Colour tag</StepTitle>
            <div role="radiogroup" aria-label="Colour tag" className="flex flex-wrap gap-2">
              {TAG_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  role="radio"
                  aria-checked={shownTag === c}
                  aria-label={TAG_LABEL[c]}
                  onClick={() => setTagColor(c)}
                  className={cn(
                    "flex size-11 items-center justify-center rounded-full border-2",
                    shownTag === c ? "border-primary" : "border-transparent"
                  )}
                >
                  <span className={cn("size-7 rounded-full", TAG_STRONG_BG[c])} />
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Summary (like a receipt) */}
        <aside className="flex flex-col gap-4 border-t border-border bg-background p-5 max-md:pb-6 md:min-h-0 md:overflow-y-auto md:border-t-0 md:border-l">
          <h3 className="section-label">Summary</h3>
          {pet ? (
            <div className="flex items-center gap-3">
              <PetAvatar name={pet.name} icon={pet.avatar_icon} color={pet.avatar_color} size={44} />
              <div className="min-w-0">
                <p className="truncate text-[16px] font-bold">{pet.name}</p>
                <p className="truncate text-[13px] text-muted-foreground">
                  {pet.customer.name} · {formatPhone(pet.customer.phone_e164)}
                </p>
              </div>
            </div>
          ) : (
            <p className="text-[14px] text-muted-foreground">No pet chosen yet.</p>
          )}
          {pet?.allergies ? (
            <p role="alert" className="flex items-start gap-2 rounded-lg bg-danger-soft px-3.5 py-2.5 text-[14px] font-semibold text-danger">
              <AlertTriangle className="mt-0.5 size-4 shrink-0" /> Allergy: {pet.allergies}
            </p>
          ) : null}
          {pet?.behaviour_notes ? (
            <p className="flex items-start gap-2 rounded-lg bg-warn-soft px-3.5 py-2.5 text-[14px] font-semibold text-warn">
              <AlertTriangle className="mt-0.5 size-4 shrink-0" /> {pet.behaviour_notes}
            </p>
          ) : null}

          <dl className="rounded-xl border border-border bg-card text-[14px]">
            <SumRow label="Service">{kind === "bath" ? (bath?.name ?? `Bath${pet ? ` · ${SIZE_LABEL[pet.size]}` : ""}`) : "Hotel"}</SumRow>
            {kind === "hotel" ? (
              <>
                <SumRow label="Room">{room ? `${room.code} · ${room.room_type.label}` : "—"}</SumRow>
                <SumRow label="Dates">{`${shortDate(inDate)} ${inTime} – ${shortDate(outDate)} ${outTime}`}</SumRow>
                <SumRow label="Nights">{chargedNights}</SumRow>
              </>
            ) : (
              <>
                <SumRow label="Date">{formatDay(toIso(bathDate, "12:00"))}</SumRow>
                <SumRow label="Time">{bathTime ? `${bathTime}–${hhmm(minutes(bathTime) + duration)}` : "—"}</SumRow>
                <SumRow label="Staff">{setup.staff.find((s) => s.id === staffId)?.name ?? "Unassigned"}</SumRow>
              </>
            )}
            <div className="border-t border-dashed border-border" />
            <SumRow label={kind === "hotel" ? `${chargedNights} night${chargedNights > 1 ? "s" : ""} × ${formatMoney(room?.room_type.price_per_night ?? 0)}` : "Bath"}>
              {formatMoney(basePrice)}
            </SumRow>
            {chosenAddons.map((a) => (
              <SumRow key={a.id} label={a.name}>
                {formatMoney(a.price)}
              </SumRow>
            ))}
            <SumRow label={<span className="font-bold text-foreground">Total</span>}>
              <span className="text-[17px] font-bold">{formatMoney(total)}</span>
            </SumRow>
          </dl>
          {kind === "hotel" && pet && room && room.room_type.code !== pet.size ? (
            <p className="rounded-lg bg-warn-soft px-3.5 py-2.5 text-[13px] text-warn">
              {room.code} is a {room.room_type.label.toLowerCase()}; {pet.name} is {pet.size === "cat" ? "a cat" : `a ${SIZE_LABEL[pet.size].toLowerCase()} dog`}.
            </p>
          ) : null}

          <label className="flex min-h-11 items-center justify-between gap-3 text-[14px] font-semibold">
            WhatsApp reminder the day before
            <Switch checked={whatsapp} onCheckedChange={setWhatsapp} />
          </label>
          <Textarea aria-label="Notes" placeholder="Notes" value={notes} onChange={(e) => setNotes(e.target.value)} className="min-h-16" />

          <FormError message={error} />

          <Button size="lg" className="hidden w-full md:inline-flex" disabled={busy} onClick={save}>
            {busy ? "Saving…" : editing ? `Save changes · ${formatMoney(total)}` : "Confirm booking"}
          </Button>
        </aside>
      </div>

      {/* Phone: confirm bar stuck to the bottom of the window while scrolling.
          ("sticky", not "fixed": the window's open animation breaks "fixed".) */}
      <div className="sticky bottom-0 z-10 mt-auto border-t border-border bg-card p-3 pb-[max(12px,env(safe-area-inset-bottom))] md:hidden">
        <Button size="lg" className="w-full" disabled={busy} onClick={save}>
          {busy ? "Saving…" : `${editing ? "Save" : "Confirm"} · ${formatMoney(total)}`}
        </Button>
      </div>

      {/* New customer, then their first pet */}
      <CustomerFormDialog
        open={newCustomerOpen}
        onOpenChange={setNewCustomerOpen}
        onSaved={(c) => {
          setNewCustomerOpen(false)
          setNewPetOwner(c)
        }}
      />
      {newPetOwner ? (
        <PetFormDialog
          open
          onOpenChange={(o) => !o && setNewPetOwner(null)}
          customerId={newPetOwner.id}
          ownerName={newPetOwner.name}
          onSaved={async (id) => {
            setNewPetOwner(null)
            await loadPets()
            setPetId(id)
            setPhonePicking(false)
          }}
        />
      ) : null}
    </>
  )
}

function SumRow({ label, children }: { label: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3 px-4 py-2">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-right">{children}</dd>
    </div>
  )
}
