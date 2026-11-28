"use client"

import { Plus } from "lucide-react"
import { useCallback, useEffect, useState } from "react"

import { Field, FormError } from "@/components/common/field"
import { SegmentedControl } from "@/components/common/segmented-control"
import { TagPill } from "@/components/common/tag-pill"
import { SaveBar, SettingsCard, SettingsRow, useSave } from "@/components/settings/settings-ui"
import { useStaff } from "@/components/staff/staff-provider"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import {
  addStaff,
  changeMyPin,
  getSetting,
  listAllStaff,
  resetStaffPin,
  saveSetting,
  updateStaff,
  type StaffFull,
} from "@/lib/settings"

/** A 4-digit PIN box (shows dots, opens the number keypad on iPad). */
function PinInput({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <Input
      aria-label={label}
      type="password"
      inputMode="numeric"
      autoComplete="off"
      maxLength={4}
      value={value}
      onChange={(e) => onChange(e.target.value.replace(/\D/g, "").slice(0, 4))}
      className="w-28 text-center tracking-[0.4em]"
    />
  )
}

const isPin = (p: string) => /^\d{4}$/.test(p)

export function StaffPinSection() {
  const { staff: me } = useStaff()
  const [staff, setStaff] = useState<StaffFull[] | null>(null)
  const [lockMinutes, setLockMinutes] = useState("10")
  const [dialog, setDialog] = useState<{ mode: "add" } | { mode: "edit" | "pin"; person: StaffFull } | null>(null)

  // Change my PIN
  const [current, setCurrent] = useState("")
  const [next, setNext] = useState("")
  const [again, setAgain] = useState("")
  const pinSave = useSave()
  const lockSave = useSave()

  const load = useCallback(() => listAllStaff().then(setStaff), [])
  useEffect(() => {
    load()
    getSetting<number>("auto_lock_minutes", 10).then((m) => setLockMinutes(String(m)))
  }, [load])

  return (
    <div className="flex flex-col gap-6">
      <SettingsCard title={`Change my PIN (${me.name})`}>
        <SettingsRow label="Current PIN">
          <PinInput label="Current PIN" value={current} onChange={setCurrent} />
        </SettingsRow>
        <SettingsRow label="New PIN">
          <PinInput label="New PIN" value={next} onChange={setNext} />
        </SettingsRow>
        <SettingsRow label="New PIN again">
          <PinInput label="New PIN again" value={again} onChange={setAgain} />
        </SettingsRow>
      </SettingsCard>
      <SaveBar
        {...pinSave}
        label="Change PIN"
        disabled={!isPin(current) || !isPin(next) || !isPin(again)}
        onSave={() => {
          if (next !== again) return pinSave.setError("The two new PINs are different.")
          pinSave.run(async () => {
            await changeMyPin(current, next)
            setCurrent("")
            setNext("")
            setAgain("")
          })
        }}
      />

      <SettingsCard title="Staff" footer="Each person unlocks the iPad with their own PIN. No two people can have the same PIN.">
        {staff === null ? (
          <p className="p-4 text-[14px] text-muted-foreground">Loading…</p>
        ) : (
          staff.map((s) => (
            <SettingsRow key={s.id} label={<span className={s.active ? "" : "text-muted-foreground"}>{s.name}</span>} hint={s.role === "owner" ? "Owner" : "Staff"}>
              {!s.active ? <TagPill tone="neutral">Off</TagPill> : null}
              <Button variant="ghost" className="text-primary" onClick={() => setDialog({ mode: "pin", person: s })}>
                {s.active ? "New PIN" : "Switch on"}
              </Button>
              <Button variant="ghost" className="text-primary" onClick={() => setDialog({ mode: "edit", person: s })}>
                Edit
              </Button>
            </SettingsRow>
          ))
        )}
        <div className="border-t border-line-soft p-2">
          <Button variant="ghost" className="text-primary" onClick={() => setDialog({ mode: "add" })}>
            <Plus className="size-4" /> Add staff
          </Button>
        </div>
      </SettingsCard>

      <SettingsCard title="Auto-lock">
        <SettingsRow label="Lock the iPad after" hint="with no taps">
          <select
            aria-label="Auto-lock minutes"
            value={lockMinutes}
            onChange={(e) => setLockMinutes(e.target.value)}
            className="h-11 rounded-lg border border-input bg-card px-3 text-base"
          >
            {[5, 10, 15, 30].map((m) => (
              <option key={m} value={m}>
                {m} minutes
              </option>
            ))}
          </select>
        </SettingsRow>
      </SettingsCard>
      <SaveBar {...lockSave} onSave={() => lockSave.run(() => saveSetting("auto_lock_minutes", Number(lockMinutes)))} />

      <StaffDialog
        dialog={dialog}
        onClose={() => setDialog(null)}
        onSaved={() => {
          setDialog(null)
          load()
        }}
      />
    </div>
  )
}

function StaffDialog({
  dialog,
  onClose,
  onSaved,
}: {
  dialog: { mode: "add" } | { mode: "edit" | "pin"; person: StaffFull } | null
  onClose: () => void
  onSaved: () => void
}) {
  return (
    <Dialog open={Boolean(dialog)} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>{dialog ? <StaffForm key={dialog.mode + ("person" in dialog ? dialog.person.id : "")} dialog={dialog} onCancel={onClose} onSaved={onSaved} /> : null}</DialogContent>
    </Dialog>
  )
}

function StaffForm({
  dialog,
  onCancel,
  onSaved,
}: {
  dialog: { mode: "add" } | { mode: "edit" | "pin"; person: StaffFull }
  onCancel: () => void
  onSaved: () => void
}) {
  const person = "person" in dialog ? dialog.person : null
  const [name, setName] = useState(person?.name ?? "")
  const [role, setRole] = useState<"owner" | "staff">(person?.role ?? "staff")
  const [active, setActive] = useState(person?.active ?? true)
  const [pin, setPin] = useState("")
  const [pinAgain, setPinAgain] = useState("")
  const save = useSave()
  const needsPin = dialog.mode !== "edit"

  const title = dialog.mode === "add" ? "Add staff" : dialog.mode === "edit" ? `Edit ${person!.name}` : person!.active ? `New PIN for ${person!.name}` : `Switch ${person!.name} back on`

  function submit() {
    if (needsPin && pin !== pinAgain) return save.setError("The two PINs are different.")
    save
      .run(async () => {
        if (dialog.mode === "add") await addStaff(name.trim(), role, pin)
        else if (dialog.mode === "edit") await updateStaff(person!.id, name.trim(), role, active)
        else await resetStaffPin(person!.id, pin)
      })
      .then((ok) => ok && onSaved())
  }

  return (
    <div className="flex flex-col gap-4">
      <DialogHeader>
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription>{needsPin ? "Choose a 4-digit PIN nobody else uses. Tell it to them in person." : "Name, role and whether they can unlock the iPad."}</DialogDescription>
      </DialogHeader>
      {dialog.mode !== "pin" ? (
        <>
          <Field label="Name" htmlFor="staff-name">
            <Input id="staff-name" value={name} onChange={(e) => setName(e.target.value)} />
          </Field>
          <Field label="Role" hint="Only the owner can open Settings.">
            <SegmentedControl
              label="Role"
              value={role}
              onChange={setRole}
              options={[
                { value: "staff", label: "Staff" },
                { value: "owner", label: "Owner" },
              ]}
            />
          </Field>
        </>
      ) : null}
      {dialog.mode === "edit" && person!.active ? (
        <label className="flex min-h-11 items-center justify-between gap-3 text-[14px] font-semibold">
          Can unlock the iPad
          <Switch checked={active} onCheckedChange={setActive} />
        </label>
      ) : null}
      {needsPin ? (
        <div className="flex gap-4">
          <Field label="PIN">
            <PinInput label="PIN" value={pin} onChange={setPin} />
          </Field>
          <Field label="PIN again">
            <PinInput label="PIN again" value={pinAgain} onChange={setPinAgain} />
          </Field>
        </div>
      ) : null}
      <FormError message={save.error} />
      <DialogFooter>
        <Button variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
        <Button disabled={save.state === "saving" || (dialog.mode !== "pin" && !name.trim()) || (needsPin && (!isPin(pin) || !isPin(pinAgain)))} onClick={submit}>
          {save.state === "saving" ? "Saving…" : "Save"}
        </Button>
      </DialogFooter>
    </div>
  )
}
