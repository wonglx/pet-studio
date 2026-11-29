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
  addService,
  getSetting,
  listAllServices,
  listRoomTypes,
  saveSetting,
  updateRoomType,
  updateService,
  type HotelTimes,
  type MemberDiscounts,
  type RoomType,
  type ServiceFull,
} from "@/lib/settings"

const BATH_LABEL: Record<PetSize, string> = {
  small: "Small (0–10 kg)",
  medium: "Medium (10–25 kg)",
  large: "Large (25 kg+)",
  cat: "Cat",
}

type Edit = { price: string; duration: string; name: string; active: boolean }

export function ServicesPricesSection() {
  const [services, setServices] = useState<ServiceFull[] | null>(null)
  const [roomTypes, setRoomTypes] = useState<RoomType[]>([])
  const [edits, setEdits] = useState<Record<string, Edit>>({})
  const [roomPrices, setRoomPrices] = useState<Record<string, string>>({})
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
    ]).then(([s, rt, t, d]) => {
      if (cancelled) return
      setServices(s)
      setRoomTypes(rt)
      setEdits(
        Object.fromEntries(
          s.map((x) => [x.id, { price: String(Number(x.price)), duration: String(x.duration_min ?? ""), name: x.name, active: x.active }])
        )
      )
      setRoomPrices(Object.fromEntries(rt.map((r) => [r.id, String(Number(r.price_per_night))])))
      setTimes(t)
      setDiscounts({ vip: String(d.vip), vvip: String(d.vvip) })
    })
    return () => {
      cancelled = true
    }
  }, [version])

  if (!services) return <p className="text-[14px] text-muted-foreground">Loading…</p>
  const edit = (id: string, patch: Partial<Edit>) => setEdits((e) => ({ ...e, [id]: { ...e[id], ...patch } }))
  const baths = (["small", "medium", "large", "cat"] as PetSize[]).map((size) => services.find((s) => s.kind === "bath" && s.size === size && s.active) ?? services.find((s) => s.kind === "bath" && s.size === size))

  function problem(): string | null {
    for (const s of services!) {
      const e = edits[s.id]
      if (!isMoney(e.price)) return `Check the price of "${s.name}".`
      if (s.kind === "bath" && !(Number(e.duration) > 0)) return `Check the minutes of "${s.name}".`
      if (s.kind !== "bath" && !e.name.trim()) return "Every add-on and product needs a name."
    }
    for (const r of roomTypes) if (!isMoney(roomPrices[r.id])) return `Check the price of "${r.label}".`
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
        e.active !== s.active
      if (changed) {
        await updateService(s.id, {
          price: Number(e.price),
          name: e.name.trim(),
          active: e.active,
          ...(s.kind === "bath" ? { duration_min: Number(e.duration) } : {}),
        })
      }
    }
    for (const r of roomTypes) {
      if (Number(roomPrices[r.id]) !== Number(r.price_per_night)) await updateRoomType(r.id, Number(roomPrices[r.id]))
    }
    await saveSetting("hotel_times", times)
    await saveSetting("member_discounts", { vip: Number(discounts.vip), vvip: Number(discounts.vvip) })
    await load()
  }

  return (
    <div className="flex flex-col gap-6">
      <SettingsCard title="Bath prices by size" footer="The bath length decides how long the booking is on the calendar.">
        {baths.map((s) =>
          s ? (
            <SettingsRow key={s.id} label={BATH_LABEL[s.size!]}>
              <NumberInput label={`${BATH_LABEL[s.size!]} price`} prefix="RM" value={edits[s.id].price} onChange={(v) => edit(s.id, { price: v })} />
              <NumberInput label={`${BATH_LABEL[s.size!]} minutes`} step="15" suffix="min" value={edits[s.id].duration} onChange={(v) => edit(s.id, { duration: v })} />
            </SettingsRow>
          ) : null
        )}
      </SettingsCard>

      <SettingsCard title="Hotel price per night">
        {roomTypes.map((r) => (
          <SettingsRow key={r.id} label={r.label}>
            <NumberInput label={`${r.label} price per night`} prefix="RM" value={roomPrices[r.id] ?? ""} onChange={(v) => setRoomPrices((p) => ({ ...p, [r.id]: v }))} />
          </SettingsRow>
        ))}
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
