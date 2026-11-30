"use client"

import { Plus } from "lucide-react"
import { useEffect, useState } from "react"

import { TimeSelect } from "@/components/common/time-select"
import { NumberInput, SaveBar, SettingsCard, SettingsRow, isMoney, useSave } from "@/components/settings/settings-ui"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import type { PetSize } from "@/lib/pets"
import {
  addRoomType,
  addService,
  getSetting,
  listAllRooms,
  listAllServices,
  listRoomTypes,
  saveSetting,
  updateRoomType,
  updateService,
  type HotelTimes,
  type MemberDiscounts,
  type RoomFull,
  type RoomType,
  type ServiceFull,
} from "@/lib/settings"

const SIZES: PetSize[] = ["small", "medium", "large", "cat"]
const BATH_LABEL: Record<PetSize, string> = {
  small: "Small (0–10 kg)",
  medium: "Medium (10–25 kg)",
  large: "Large (25 kg+)",
  cat: "Cat",
}
const ROOM_FOR_LABEL: Record<PetSize, string> = {
  small: "Small dog",
  medium: "Medium dog",
  large: "Large dog",
  cat: "Cat",
}

type Edit = { price: string; duration: string; name: string; active: boolean; size: PetSize | null }
type RoomTypeEdit = { label: string; code: PetSize; price: string; active: boolean }

/** Pet-size picker used by the Bath and Hotel cards. */
function SizeSelect({ value, onChange, label, labels }: { value: PetSize; onChange: (v: PetSize) => void; label: string; labels: Record<PetSize, string> }) {
  return (
    <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value as PetSize)} className="h-11 rounded-lg border border-input bg-card px-3 text-base">
      {SIZES.map((sz) => (
        <option key={sz} value={sz}>
          {labels[sz]}
        </option>
      ))}
    </select>
  )
}

/** A two-line row: name + on/off on top, the other fields underneath. */
function ItemRow({ top, children }: { top: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2 border-t border-line-soft px-4 py-3 first:border-t-0">
      <div className="flex items-center gap-3">{top}</div>
      <div className="flex flex-wrap items-center gap-2">{children}</div>
    </div>
  )
}

export function ServicesPricesSection() {
  const [services, setServices] = useState<ServiceFull[] | null>(null)
  const [roomTypes, setRoomTypes] = useState<RoomType[]>([])
  const [edits, setEdits] = useState<Record<string, Edit>>({})
  const [typeEdits, setTypeEdits] = useState<Record<string, RoomTypeEdit>>({})
  const [rooms, setRooms] = useState<RoomFull[]>([])
  const [times, setTimes] = useState<HotelTimes>({ check_in: "15:00", check_out: "12:00" })
  const [discounts, setDiscounts] = useState({ vip: "5", vvip: "10" })
  const save = useSave()

  // Reload after saving (bumps the counter)
  const [version, setVersion] = useState(0)
  const load = async () => setVersion((v) => v + 1)
  useEffect(() => {
    let cancelled = false
    Promise.all([
      listAllServices(),
      listRoomTypes(),
      getSetting<HotelTimes>("hotel_times", { check_in: "15:00", check_out: "12:00" }),
      getSetting<MemberDiscounts>("member_discounts", { vip: 5, vvip: 10 }),
      listAllRooms(),
    ]).then(([s, rt, t, d, rm]) => {
      if (cancelled) return
      setServices(s)
      setRoomTypes(rt)
      setEdits(
        Object.fromEntries(
          s.map((x) => [x.id, { price: String(Number(x.price)), duration: String(x.duration_min ?? ""), name: x.name, active: x.active, size: x.size }])
        )
      )
      setTypeEdits(Object.fromEntries(rt.map((r) => [r.id, { label: r.label, code: r.code, price: String(Number(r.price_per_night)), active: r.active }])))
      setRooms(rm)
      setTimes(t)
      setDiscounts({ vip: String(d.vip), vvip: String(d.vvip) })
    })
    return () => {
      cancelled = true
    }
  }, [version])

  if (!services) return <p className="text-[14px] text-muted-foreground">Loading…</p>
  const edit = (id: string, patch: Partial<Edit>) => setEdits((e) => ({ ...e, [id]: { ...e[id], ...patch } }))
  const editType = (id: string, patch: Partial<RoomTypeEdit>) => setTypeEdits((e) => ({ ...e, [id]: { ...e[id], ...patch } }))
  const baths = services
    .filter((s) => s.kind === "bath")
    .sort((a, b) => SIZES.indexOf(a.size!) - SIZES.indexOf(b.size!) || Number(a.price) - Number(b.price))
  // Sizes with nothing switched on (gentle warning)
  const noBath = SIZES.filter((sz) => !baths.some((b) => edits[b.id].active && edits[b.id].size === sz))
  const noRoomType = SIZES.filter((sz) => !roomTypes.some((r) => typeEdits[r.id].active && typeEdits[r.id].code === sz))

  function problem(): string | null {
    for (const s of services!) {
      const e = edits[s.id]
      if (!isMoney(e.price)) return `Check the price of "${s.name}".`
      if (s.kind === "bath" && !(Number(e.duration) > 0)) return `Check the minutes of "${s.name}".`
      if (!e.name.trim()) return s.kind === "bath" ? "Every bath needs a name." : "Every add-on and product needs a name."
    }
    for (const r of roomTypes) {
      const e = typeEdits[r.id]
      if (!e.label.trim()) return "Every room type needs a name."
      if (!isMoney(e.price)) return `Check the price of "${e.label}".`
      const used = rooms.filter((rm) => rm.active && rm.room_type_id === r.id).map((rm) => rm.code)
      if (!e.active && used.length)
        return `"${e.label}" is still used by room ${used.join(", ")}. Move ${used.length > 1 ? "those rooms" : "that room"} to another type first (Settings › Hotel rooms).`
    }
    for (const k of ["vip", "vvip"] as const) {
      const n = Number(discounts[k])
      if (!(n >= 0 && n <= 100)) return "Member discounts must be between 0 and 100 %."
    }
    return null
  }

  async function saveAll() {
    for (const s of services!) {
      const e = edits[s.id]
      const changed =
        Number(e.price) !== Number(s.price) ||
        (s.kind === "bath" && Number(e.duration) !== s.duration_min) ||
        e.name.trim() !== s.name ||
        e.active !== s.active ||
        (s.kind === "bath" && e.size !== s.size)
      if (changed) {
        await updateService(s.id, {
          price: Number(e.price),
          name: e.name.trim(),
          active: e.active,
          ...(s.kind === "bath" ? { duration_min: Number(e.duration), size: e.size } : {}),
        })
      }
    }
    for (const r of roomTypes) {
      const e = typeEdits[r.id]
      if (Number(e.price) !== Number(r.price_per_night) || e.label.trim() !== r.label || e.code !== r.code || e.active !== r.active) {
        await updateRoomType(r.id, { price_per_night: Number(e.price), label: e.label.trim(), code: e.code, active: e.active })
      }
    }
    await saveSetting("hotel_times", times)
    await saveSetting("member_discounts", { vip: Number(discounts.vip), vvip: Number(discounts.vvip) })
    await load()
  }

  return (
    <div className="flex flex-col gap-6">
      <SettingsCard
        title="Bath prices by size"
        footer={
          <>
            The minutes decide how long the bath is on the calendar. When a size has more than one bath, New Booking asks which one.
            Switched-off baths are hidden; old bookings keep their price.
            {noBath.length ? (
              <span className="mt-1 block font-semibold text-warn">No bath switched on for: {noBath.map((sz) => BATH_LABEL[sz]).join(", ")}.</span>
            ) : null}
          </>
        }
      >
        {baths.map((s) => {
          const e = edits[s.id]
          return (
            <ItemRow
              key={s.id}
              top={
                <>
                  <Input aria-label="Bath name" className="h-11 min-w-0 flex-1" value={e.name} onChange={(ev) => edit(s.id, { name: ev.target.value })} />
                  <Switch aria-label={`${e.name} on`} checked={e.active} onCheckedChange={(on) => edit(s.id, { active: on })} />
                </>
              }
            >
              <SizeSelect label={`${e.name} size`} labels={BATH_LABEL} value={e.size ?? "small"} onChange={(v) => edit(s.id, { size: v })} />
              <NumberInput label={`${e.name} price`} prefix="RM" value={e.price} onChange={(v) => edit(s.id, { price: v })} />
              <NumberInput label={`${e.name} minutes`} step="15" suffix="min" value={e.duration} onChange={(v) => edit(s.id, { duration: v })} />
            </ItemRow>
          )
        })}
        <NewBathRow onAdded={load} />
      </SettingsCard>

      <SettingsCard
        title="Hotel price per night"
        footer={
          <>
            Room types are given to rooms in Settings › Hotel rooms. A room type can only be switched off when no room uses it.
            {noRoomType.length ? (
              <span className="mt-1 block font-semibold text-warn">No room type switched on for: {noRoomType.map((sz) => ROOM_FOR_LABEL[sz]).join(", ")}.</span>
            ) : null}
          </>
        }
      >
        {roomTypes.map((r) => {
          const e = typeEdits[r.id]
          return (
            <ItemRow
              key={r.id}
              top={
                <>
                  <Input aria-label="Room type name" className="h-11 min-w-0 flex-1" value={e.label} onChange={(ev) => editType(r.id, { label: ev.target.value })} />
                  <Switch aria-label={`${e.label} on`} checked={e.active} onCheckedChange={(on) => editType(r.id, { active: on })} />
                </>
              }
            >
              <SizeSelect label={`${e.label} is for`} labels={ROOM_FOR_LABEL} value={e.code} onChange={(v) => editType(r.id, { code: v })} />
              <NumberInput label={`${e.label} price per night`} prefix="RM" suffix="/ night" value={e.price} onChange={(v) => editType(r.id, { price: v })} />
            </ItemRow>
          )
        })}
        <NewRoomTypeRow onAdded={load} />
      </SettingsCard>

      <SettingsCard title="Hotel check-in and check-out">
        <SettingsRow label="Default check-in">
          <TimeSelect aria-label="Default check-in" className="w-[104px]" value={times.check_in} onChange={(v) => setTimes({ ...times, check_in: v })} />
        </SettingsRow>
        <SettingsRow label="Default check-out" hint="Checking out later adds one night">
          <TimeSelect aria-label="Default check-out" className="w-[104px]" value={times.check_out} onChange={(v) => setTimes({ ...times, check_out: v })} />
        </SettingsRow>
      </SettingsCard>

      <ExtrasCard kind="addon" title="Add-ons" services={services} edits={edits} onEdit={edit} onAdded={load} />
      <ExtrasCard kind="product" title="Products" services={services} edits={edits} onEdit={edit} onAdded={load} />
      <ExtrasCard kind="other" title="Other services" services={services} edits={edits} onEdit={edit} onAdded={load} />

      <SettingsCard title="Member discounts" footer="Taken off the bill at Checkout.">
        <SettingsRow label="VIP">
          <NumberInput label="VIP discount" step="1" suffix="%" value={discounts.vip} onChange={(v) => setDiscounts({ ...discounts, vip: v })} />
        </SettingsRow>
        <SettingsRow label="VVIP">
          <NumberInput label="VVIP discount" step="1" suffix="%" value={discounts.vvip} onChange={(v) => setDiscounts({ ...discounts, vvip: v })} />
        </SettingsRow>
      </SettingsCard>

      <SaveBar
        {...save}
        onSave={() => {
          const p = problem()
          if (p) return save.setError(p)
          save.run(saveAll)
        }}
      />
    </div>
  )
}

/** Add-ons or products: name, price, on/off, and a row to add a new one. */
function ExtrasCard({
  kind,
  title,
  services,
  edits,
  onEdit,
  onAdded,
}: {
  kind: "addon" | "product" | "other"
  title: string
  services: ServiceFull[]
  edits: Record<string, Edit>
  onEdit: (id: string, patch: Partial<Edit>) => void
  onAdded: () => Promise<void>
}) {
  const [name, setName] = useState("")
  const [price, setPrice] = useState("")
  const add = useSave()
  const items = services.filter((s) => s.kind === kind)
  const one = kind === "addon" ? "add-on" : kind === "product" ? "product" : "service"
  return (
    <SettingsCard title={title} footer={`Switched-off ${one}s are hidden from New Booking and Checkout; old bookings keep their price.`}>
      {items.map((s) => (
        <SettingsRow key={s.id} label={<Input aria-label={`${one} name`} className="h-10 w-56" value={edits[s.id].name} onChange={(e) => onEdit(s.id, { name: e.target.value })} />}>
          <NumberInput label={`${edits[s.id].name} price`} prefix="RM" value={edits[s.id].price} onChange={(v) => onEdit(s.id, { price: v })} />
          <Switch aria-label={`${edits[s.id].name} on`} checked={edits[s.id].active} onCheckedChange={(on) => onEdit(s.id, { active: on })} />
        </SettingsRow>
      ))}
      <SettingsRow label={<Input aria-label={`New ${one} name`} placeholder={`New ${one}`} className="h-10 w-56" value={name} onChange={(e) => setName(e.target.value)} />}>
        <NumberInput label={`New ${one} price`} prefix="RM" value={price} onChange={setPrice} />
        <Button
          variant="secondary"
          disabled={!name.trim() || !isMoney(price) || add.state === "saving"}
          onClick={() =>
            add.run(async () => {
              await addService({ kind, name: name.trim(), price: Number(price) })
              setName("")
              setPrice("")
              await onAdded()
            })
          }
        >
          <Plus className="size-4" /> Add
        </Button>
      </SettingsRow>
      {add.error ? <p className="px-4 pb-3 text-[13px] text-danger">{add.error}</p> : null}
    </SettingsCard>
  )
}

/** Last row of the Bath card: add a new bath. */
function NewBathRow({ onAdded }: { onAdded: () => Promise<void> }) {
  const [name, setName] = useState("")
  const [size, setSize] = useState<PetSize>("small")
  const [price, setPrice] = useState("")
  const [minutes, setMinutes] = useState("60")
  const add = useSave()
  const ok = name.trim() && isMoney(price) && Number(minutes) > 0
  return (
    <ItemRow top={<Input aria-label="New bath name" placeholder="New bath, e.g. Bath + Haircut" className="h-11 min-w-0 flex-1" value={name} onChange={(e) => setName(e.target.value)} />}>
      <SizeSelect label="New bath size" labels={BATH_LABEL} value={size} onChange={setSize} />
      <NumberInput label="New bath price" prefix="RM" value={price} onChange={setPrice} />
      <NumberInput label="New bath minutes" step="15" suffix="min" value={minutes} onChange={setMinutes} />
      <Button
        variant="secondary"
        disabled={!ok || add.state === "saving"}
        onClick={() =>
          add.run(async () => {
            await addService({ kind: "bath", name: name.trim(), size, price: Number(price), duration_min: Number(minutes) })
            setName("")
            setPrice("")
            await onAdded()
          })
        }
      >
        <Plus className="size-4" /> Add
      </Button>
      {add.error ? <p className="basis-full text-[13px] text-danger">{add.error}</p> : null}
    </ItemRow>
  )
}

/** Last row of the Hotel card: add a new room type. */
function NewRoomTypeRow({ onAdded }: { onAdded: () => Promise<void> }) {
  const [label, setLabel] = useState("")
  const [code, setCode] = useState<PetSize>("small")
  const [price, setPrice] = useState("")
  const add = useSave()
  return (
    <ItemRow top={<Input aria-label="New room type name" placeholder="New room type, e.g. Deluxe room" className="h-11 min-w-0 flex-1" value={label} onChange={(e) => setLabel(e.target.value)} />}>
      <SizeSelect label="New room type is for" labels={ROOM_FOR_LABEL} value={code} onChange={setCode} />
      <NumberInput label="New room type price per night" prefix="RM" suffix="/ night" value={price} onChange={setPrice} />
      <Button
        variant="secondary"
        disabled={!label.trim() || !isMoney(price) || add.state === "saving"}
        onClick={() =>
          add.run(async () => {
            await addRoomType({ code, label: label.trim(), price_per_night: Number(price) })
            setLabel("")
            setPrice("")
            await onAdded()
          })
        }
      >
        <Plus className="size-4" /> Add
      </Button>
      {add.error ? <p className="basis-full text-[13px] text-danger">{add.error}</p> : null}
    </ItemRow>
  )
}
