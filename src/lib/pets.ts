import type { TagColor } from "@/lib/tag-colors"

export type Species = "dog" | "cat"
export type PetSize = "small" | "medium" | "large" | "cat"
export type AvatarIcon = "dog" | "cat" | "initial"

/** Bath / Hotel / Food / Shampoo notes for one pet (pets.care_notes). */
export type CareNotes = { bath?: string; shampoo?: string; hotel?: string; food?: string }

export type Pet = {
  id: string
  customer_id: string
  name: string
  species: Species
  breed: string | null
  sex: "male" | "female" | null
  birth_date: string | null
  weight_kg: number | null
  size: PetSize
  neutered: boolean
  allergies: string | null
  behaviour_notes: string | null
  care_notes: CareNotes
  avatar_icon: AvatarIcon
  avatar_color: TagColor
  tag_color: TagColor | null
  created_at: string
}

export const SIZE_LABEL: Record<PetSize, string> = {
  small: "Small",
  medium: "Medium",
  large: "Large",
  cat: "Cat",
}

export const CARE_NOTE_FIELDS: { key: keyof CareNotes; label: string }[] = [
  { key: "bath", label: "Bath" },
  { key: "shampoo", label: "Shampoo" },
  { key: "hotel", label: "Hotel" },
  { key: "food", label: "Food" },
]

/** Dog size from weight (Settings: Small 0–10 kg, Medium 10–25 kg, Large 25 kg+). Cats are always "cat". */
export function sizeFromWeight(species: Species, weightKg: number | null): PetSize | null {
  if (species === "cat") return "cat"
  if (weightKg == null || !(weightKg > 0)) return null
  if (weightKg < 10) return "small"
  if (weightKg < 25) return "medium"
  return "large"
}

/** "3 yrs", "1 yr", "8 mos", "3 wks" from a birth date, or null. */
export function formatAge(birthDate: string | null, today: Date = new Date()): string | null {
  if (!birthDate) return null
  const birth = new Date(birthDate + "T00:00:00")
  if (Number.isNaN(birth.getTime()) || birth > today) return null
  let months = (today.getFullYear() - birth.getFullYear()) * 12 + (today.getMonth() - birth.getMonth())
  if (today.getDate() < birth.getDate()) months -= 1
  if (months >= 12) {
    const years = Math.floor(months / 12)
    return years === 1 ? "1 yr" : `${years} yrs`
  }
  if (months >= 1) return months === 1 ? "1 mo" : `${months} mos`
  const weeks = Math.floor((today.getTime() - birth.getTime()) / (7 * 24 * 3600 * 1000))
  return weeks <= 1 ? "1 wk" : `${weeks} wks`
}

/** "Toy Poodle · Female · 5 yrs · 4.2 kg · Small" (empty parts left out). */
export function petSummary(pet: Pet): string {
  return [
    pet.breed,
    pet.sex === "male" ? "Male" : pet.sex === "female" ? "Female" : null,
    formatAge(pet.birth_date),
    pet.weight_kg != null ? `${Number(pet.weight_kg)} kg` : null,
    SIZE_LABEL[pet.size],
  ]
    .filter(Boolean)
    .join(" · ")
}
