"use client"

import { useState } from "react"

import { Field, FormError } from "@/components/common/field"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Textarea } from "@/components/ui/textarea"
import { saveErrorMessage, updatePet } from "@/lib/customers"
import { CARE_NOTE_FIELDS, type CareNotes, type Pet } from "@/lib/pets"

/** Edit a pet's care notes: bath, shampoo, hotel, food. */
export function CareNotesDialog({
  open,
  onOpenChange,
  pet,
  onSaved,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  pet: Pet
  onSaved: () => void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        {open ? <CareNotesForm key={pet.id} pet={pet} onSaved={onSaved} onCancel={() => onOpenChange(false)} /> : null}
      </DialogContent>
    </Dialog>
  )
}

function CareNotesForm({ pet, onSaved, onCancel }: { pet: Pet; onSaved: () => void; onCancel: () => void }) {
  const [notes, setNotes] = useState<CareNotes>(pet.care_notes ?? {})
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    // Keep only filled-in notes
    const cleaned: CareNotes = {}
    for (const { key } of CARE_NOTE_FIELDS) {
      const value = notes[key]?.trim()
      if (value) cleaned[key] = value
    }
    try {
      await updatePet(pet.id, { care_notes: cleaned })
      onSaved()
    } catch (err) {
      setError(saveErrorMessage(err as { code?: string }))
      setBusy(false)
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <DialogHeader>
        <DialogTitle>Care notes for {pet.name}</DialogTitle>
        <DialogDescription className="sr-only">Bath, shampoo, hotel and food notes</DialogDescription>
      </DialogHeader>

      {CARE_NOTE_FIELDS.map(({ key, label }) => (
        <Field key={key} label={label} htmlFor={`care-${key}`}>
          <Textarea
            id={`care-${key}`}
            className="min-h-14"
            value={notes[key] ?? ""}
            onChange={(e) => setNotes((n) => ({ ...n, [key]: e.target.value }))}
          />
        </Field>
      ))}

      <FormError message={error} />

      <DialogFooter>
        <Button type="button" variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" disabled={busy}>
          {busy ? "Saving…" : "Save"}
        </Button>
      </DialogFooter>
    </form>
  )
}
