"use client"

import { Check } from "lucide-react"
import { useState } from "react"

import { Field, FormError } from "@/components/common/field"
import { SegmentedControl } from "@/components/common/segmented-control"
import { PetAvatar } from "@/components/pets/pet-avatar"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { createPet, saveErrorMessage, updatePet, type PetInput } from "@/lib/customers"
import { SIZE_LABEL, sizeFromWeight, type AvatarIcon, type Pet, type PetSize, type Species } from "@/lib/pets"
import { TAG_COLORS, TAG_SOFT_BG, colorFromName, type TagColor } from "@/lib/tag-colors"
import { cn } from "@/lib/utils"

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  customerId: string
  ownerName: string
  /** Edit this pet; leave empty to add a new one. */
  pet?: Pet | null
  onSaved: (petId: string) => void
}

/** Add or edit a pet, including its avatar icon and colour. */
export function PetFormDialog({ open, onOpenChange, customerId, ownerName, pet, onSaved }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl">
        {open ? (
          <PetForm
            key={pet?.id ?? "new"}
            customerId={customerId}
            ownerName={ownerName}
            pet={pet}
            onSaved={onSaved}
            onCancel={() => onOpenChange(false)}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  )
}

function PetForm({
  customerId,
  ownerName,
  pet,
  onSaved,
  onCancel,
}: Omit<Props, "open" | "onOpenChange"> & { onCancel: () => void }) {
  const [name, setName] = useState(pet?.name ?? "")
  const [species, setSpecies] = useState<Species>(pet?.species ?? "dog")
  const [breed, setBreed] = useState(pet?.breed ?? "")
  const [sex, setSex] = useState<"male" | "female" | null>(pet?.sex ?? null)
  const [birthDate, setBirthDate] = useState(pet?.birth_date ?? "")
  const [weight, setWeight] = useState(pet?.weight_kg != null ? String(Number(pet.weight_kg)) : "")
  const [size, setSize] = useState<PetSize | null>(pet?.size ?? null)
  const [sizeTouched, setSizeTouched] = useState(Boolean(pet))
  const [neutered, setNeutered] = useState(pet?.neutered ?? false)
  const [allergies, setAllergies] = useState(pet?.allergies ?? "")
  const [behaviour, setBehaviour] = useState(pet?.behaviour_notes ?? "")
  // Avatar: new pets get the species icon and a colour from the name, until staff choose.
  const [icon, setIcon] = useState<AvatarIcon | null>(pet?.avatar_icon ?? null)
  const [color, setColor] = useState<TagColor | null>(pet?.avatar_color ?? null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const weightKg = weight.trim() === "" ? null : Number(weight)
  const shownIcon: AvatarIcon = icon ?? species
  const shownColor: TagColor = color ?? colorFromName(name || "pet")
  // Dogs: size follows the weight until staff pick a size themselves. Cats: always "cat".
  const shownSize: PetSize | null = species === "cat" ? "cat" : sizeTouched ? size : sizeFromWeight("dog", weightKg)

  function changeSpecies(next: Species) {
    setSpecies(next)
    if (next === "dog" && size === "cat") {
      setSize(null)
      setSizeTouched(false)
    }
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!shownSize) {
      setError("Choose the size (Small, Medium or Large), or enter the weight.")
      return
    }
    if (weightKg != null && !(weightKg > 0 && weightKg < 200)) {
      setError("Weight should be a number of kg, like 4.5.")
      return
    }
    setBusy(true)
    setError(null)
    const input: PetInput = {
      customer_id: customerId,
      name: name.trim(),
      species,
      breed: breed.trim() || null,
      sex,
      birth_date: birthDate || null,
      weight_kg: weightKg,
      size: shownSize,
      neutered,
      allergies: allergies.trim() || null,
      behaviour_notes: behaviour.trim() || null,
      avatar_icon: shownIcon,
      avatar_color: shownColor,
    }
    try {
      if (pet) {
        await updatePet(pet.id, input)
        onSaved(pet.id)
      } else {
        onSaved((await createPet(input)).id)
      }
    } catch (err) {
      setError(saveErrorMessage(err as { code?: string }))
      setBusy(false)
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <DialogHeader>
        <DialogTitle>{pet ? `Edit ${pet.name}` : `New pet for ${ownerName}`}</DialogTitle>
        <DialogDescription className="sr-only">Pet details, care warnings and avatar</DialogDescription>
      </DialogHeader>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Name" htmlFor="pet-name">
          <Input id="pet-name" required value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <Field label="Dog or cat">
          <SegmentedControl
            label="Dog or cat"
            value={species}
            onChange={changeSpecies}
            options={[
              { value: "dog", label: "Dog" },
              { value: "cat", label: "Cat" },
            ]}
          />
        </Field>
        <Field label="Breed" htmlFor="pet-breed">
          <Input id="pet-breed" value={breed} onChange={(e) => setBreed(e.target.value)} />
        </Field>
        <Field label="Sex">
          <SegmentedControl
            label="Sex"
            value={sex}
            onChange={setSex}
            options={[
              { value: "male", label: "Male" },
              { value: "female", label: "Female" },
            ]}
          />
        </Field>
        <Field label="Birthday" htmlFor="pet-birthday">
          <Input id="pet-birthday" type="date" value={birthDate} onChange={(e) => setBirthDate(e.target.value)} />
        </Field>
        <Field label="Weight (kg)" htmlFor="pet-weight">
          <Input
            id="pet-weight"
            type="number"
            inputMode="decimal"
            step="0.1"
            min="0"
            value={weight}
            onChange={(e) => setWeight(e.target.value)}
          />
        </Field>
      </div>

      <Field
        label="Size"
        hint={species === "cat" ? "Cats always use the cat price." : "Picked from the weight. Tap to change."}
      >
        {species === "cat" ? (
          <SegmentedControl label="Size" value="cat" onChange={() => {}} options={[{ value: "cat", label: SIZE_LABEL.cat }]} />
        ) : (
          <SegmentedControl
            label="Size"
            value={shownSize}
            onChange={(v) => {
              setSize(v)
              setSizeTouched(true)
            }}
            options={(["small", "medium", "large"] as const).map((v) => ({ value: v, label: SIZE_LABEL[v] }))}
          />
        )}
      </Field>

      <label className="flex min-h-11 items-center justify-between gap-3">
        <span className="text-[14px] font-semibold">Neutered / spayed</span>
        <Switch checked={neutered} onCheckedChange={setNeutered} />
      </label>

      <Field label="Allergies" htmlFor="pet-allergies" hint="Shown in red on bookings and checkout.">
        <Input id="pet-allergies" value={allergies} onChange={(e) => setAllergies(e.target.value)} placeholder="e.g. Oatmeal shampoo" />
      </Field>
      <Field label="Behaviour warnings" htmlFor="pet-behaviour" hint="Shown in orange.">
        <Input id="pet-behaviour" value={behaviour} onChange={(e) => setBehaviour(e.target.value)} placeholder="e.g. Nervous with nail trims" />
      </Field>

      <Field label="Avatar">
        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-3">
            <PetAvatar name={name || "?"} icon={shownIcon} color={shownColor} size={56} />
            <SegmentedControl
              label="Avatar icon"
              className="flex-1"
              value={shownIcon}
              onChange={setIcon}
              options={[
                { value: "dog", label: "Dog" },
                { value: "cat", label: "Cat" },
                { value: "initial", label: "Letter" },
              ]}
            />
          </div>
          <div role="radiogroup" aria-label="Avatar colour" className="flex flex-wrap gap-2">
            {TAG_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                role="radio"
                aria-checked={shownColor === c}
                aria-label={c}
                onClick={() => setColor(c)}
                className={cn(
                  "flex size-11 items-center justify-center rounded-full border-2",
                  TAG_SOFT_BG[c],
                  shownColor === c ? "border-primary" : "border-transparent"
                )}
              >
                {shownColor === c ? <Check className="size-5 text-primary" strokeWidth={2.5} /> : null}
              </button>
            ))}
          </div>
        </div>
      </Field>

      <FormError message={error} />

      <DialogFooter>
        <Button type="button" variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" disabled={busy || !name.trim()}>
          {busy ? "Saving…" : pet ? "Save" : "Add pet"}
        </Button>
      </DialogFooter>
    </form>
  )
}
