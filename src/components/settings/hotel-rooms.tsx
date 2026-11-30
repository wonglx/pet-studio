"use client"

import { Plus } from "lucide-react"
import { useEffect, useState } from "react"

import { SaveBar, SettingsCard, SettingsRow, useSave } from "@/components/settings/settings-ui"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { addRoom, listAllRooms, listRoomTypes, updateRoom, type RoomFull, type RoomType } from "@/lib/settings"

function TypeSelect({ types, value, onChange, label }: { types: RoomType[]; value: string; onChange: (v: string) => void; label: string }) {
  return (
    <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} className="h-11 rounded-lg border border-input bg-card px-3 text-base">
      {types.filter((t) => t.active || t.id === value).map((t) => (
        <option key={t.id} value={t.id}>
          {t.label}
        </option>
      ))}
    </select>
  )
}

export function HotelRoomsSection() {
  const [rooms, setRooms] = useState<RoomFull[] | null>(null)
  const [types, setTypes] = useState<RoomType[]>([])
  const [edits, setEdits] = useState<Record<string, RoomFull>>({})
  const [newCode, setNewCode] = useState("")
  const [newType, setNewType] = useState("")
  const save = useSave()
  const add = useSave()

  // Reload after saving (bumps the counter)
  const [version, setVersion] = useState(0)
  const load = async () => setVersion((v) => v + 1)
  useEffect(() => {
    let cancelled = false
    Promise.all([listAllRooms(), listRoomTypes()]).then(([r, t]) => {
      if (cancelled) return
      setRooms(r)
      setTypes(t)
      setEdits(Object.fromEntries(r.map((x) => [x.id, x])))
      setNewType((cur) => cur || t.find((x) => x.active)?.id || "")
    })
    return () => {
      cancelled = true
    }
  }, [version])

  if (!rooms) return <p className="text-[14px] text-muted-foreground">Loading…</p>
  const edit = (id: string, patch: Partial<RoomFull>) => setEdits((e) => ({ ...e, [id]: { ...e[id], ...patch } }))

  return (
    <div className="flex flex-col gap-5">
      <SettingsCard footer="A switched-off room disappears from New Booking and the Pet Hotel timeline. Its old stays are kept. Prices per room type are under Services & Prices.">
        {rooms.map((r) => {
          const e = edits[r.id]
          return (
            <SettingsRow key={r.id} label={<Input aria-label="Room code" className="h-10 w-24 font-bold" value={e.code} onChange={(ev) => edit(r.id, { code: ev.target.value.toUpperCase() })} />}>
              <TypeSelect label={`Room ${e.code} type`} types={types} value={e.room_type_id} onChange={(v) => edit(r.id, { room_type_id: v })} />
              <Switch aria-label={`Room ${e.code} in use`} checked={e.active} onCheckedChange={(on) => edit(r.id, { active: on })} />
            </SettingsRow>
          )
        })}
      </SettingsCard>
      <SaveBar
        {...save}
        onSave={() => {
          if (Object.values(edits).some((e) => !e.code.trim())) return save.setError("Every room needs a code, like A1.")
          save.run(async () => {
            for (const r of rooms) {
              const e = edits[r.id]
              if (e.code.trim() !== r.code || e.room_type_id !== r.room_type_id || e.active !== r.active) {
                await updateRoom(r.id, { code: e.code.trim(), room_type_id: e.room_type_id, active: e.active })
              }
            }
            await load()
          })
        }}
      />

      <SettingsCard title="Add a room">
        <SettingsRow label={<Input aria-label="New room code" placeholder="e.g. A4" className="h-10 w-24" value={newCode} onChange={(e) => setNewCode(e.target.value.toUpperCase())} />}>
          <TypeSelect label="New room type" types={types} value={newType} onChange={setNewType} />
          <Button
            variant="secondary"
            disabled={!newCode.trim() || add.state === "saving"}
            onClick={() =>
              add.run(async () => {
                await addRoom(newCode.trim(), newType, Math.max(0, ...rooms.map((r) => r.sort_order)) + 1)
                setNewCode("")
                await load()
              })
            }
          >
            <Plus className="size-4" /> Add room
          </Button>
        </SettingsRow>
        {add.error ? <p className="px-4 pb-3 text-[13px] text-danger">{add.error}</p> : null}
      </SettingsCard>
    </div>
  )
}
