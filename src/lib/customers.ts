import type { CareNotes, Pet } from "@/lib/pets"
import { getSupabase } from "@/lib/supabase/client"
import type { TagColor } from "@/lib/tag-colors"

export type MemberLevel = "none" | "vip" | "vvip"

export const MEMBER_LABEL: Record<MemberLevel, string> = {
  none: "Regular",
  vip: "VIP",
  vvip: "VVIP",
}

export type Customer = {
  id: string
  name: string
  phone_e164: string
  member_level: MemberLevel
  points: number
  notes: string | null
  created_at: string
}

/** Customer row for the list, with their pets (only what the list needs). */
export type CustomerListItem = Customer & {
  pets: Pick<Pet, "id" | "name" | "species" | "breed" | "avatar_icon" | "avatar_color">[]
}

export type CustomerDetail = Customer & { pets: Pet[] }

export type CustomerStats = { totalSpent: number; noShows: number; lates: number }

export type Visit = {
  id: string
  kind: "bath" | "hotel"
  start_at: string
  end_at: string
  status: "pending" | "confirmed" | "in_progress" | "done" | "checked_out" | "cancelled"
  notes: string | null
  cancel_reason: "customer_late" | "customer_asked" | "no_show" | "pet_unwell" | "shop_closed" | "other" | null
  cancel_note: string | null
  staff: { name: string } | null
  room: { code: string } | null
}

/** Friendly message for database errors staff might see. */
export function saveErrorMessage(error: { code?: string; message?: string }) {
  if (error.code === "23505") return "This phone number already belongs to another customer."
  if (error.code === "42501") return "The iPad is locked. Unlock it with your PIN and try again."
  return "Could not save. Check the internet connection and try again."
}

export async function listCustomers(): Promise<CustomerListItem[]> {
  const { data, error } = await getSupabase()
    .from("customers")
    .select("id, name, phone_e164, member_level, points, notes, created_at, pets(id, name, species, breed, avatar_icon, avatar_color)")
    // The shared "Walk-in" customer (Checkout) is not a real customer
    .eq("is_walkin", false)
    .order("name")
    .limit(2000)
  if (error) throw error
  return (data ?? []) as CustomerListItem[]
}

export async function getCustomer(id: string): Promise<CustomerDetail | null> {
  const { data, error } = await getSupabase()
    .from("customers")
    .select("*, pets(*)")
    .eq("id", id)
    .order("created_at", { referencedTable: "pets" })
    .maybeSingle()
  if (error) throw error
  return data as CustomerDetail | null
}

/** Total spent (all invoices minus refunds) and number of no-shows, for the Owner card. */
export async function getCustomerStats(customerId: string): Promise<CustomerStats> {
  const supabase = getSupabase()
  const [invoices, refunds, noShows, lates] = await Promise.all([
    supabase.from("invoices").select("total").eq("customer_id", customerId),
    supabase.from("credit_notes").select("amount").eq("customer_id", customerId),
    supabase
      .from("bookings")
      .select("id", { count: "exact", head: true })
      .eq("customer_id", customerId)
      .eq("cancel_reason", "no_show"),
    supabase
      .from("bookings")
      .select("id", { count: "exact", head: true })
      .eq("customer_id", customerId)
      .or("cancel_reason.eq.customer_late,move_reason.eq.customer_late"),
  ])
  if (invoices.error) throw invoices.error
  if (refunds.error) throw refunds.error
  if (noShows.error) throw noShows.error
  if (lates.error) throw lates.error
  // Refunds (credit notes) are taken off
  const totalSpent =
    (invoices.data ?? []).reduce((sum, row) => sum + Number(row.total), 0) - (refunds.data ?? []).reduce((sum, row) => sum + Number(row.amount), 0)
  return { totalSpent, noShows: noShows.count ?? 0, lates: lates.count ?? 0 }
}

/** A pet's bookings, newest first (including cancelled ones, per CLAUDE.md). */
export async function getPetVisits(petId: string): Promise<Visit[]> {
  const { data, error } = await getSupabase()
    .from("bookings")
    .select("id, kind, start_at, end_at, status, notes, cancel_reason, cancel_note, staff:staff_id(name), room:room_id(code)")
    .eq("pet_id", petId)
    .order("start_at", { ascending: false })
    .limit(100)
  if (error) throw error
  return (data ?? []) as unknown as Visit[]
}

export type CustomerInput = {
  name: string
  phone_e164: string
  member_level: MemberLevel
  notes: string | null
}

export async function createCustomer(input: CustomerInput): Promise<Customer> {
  const { data, error } = await getSupabase().from("customers").insert(input).select().single()
  if (error) throw error
  return data as Customer
}

export async function updateCustomer(id: string, input: CustomerInput): Promise<void> {
  const { error } = await getSupabase().from("customers").update(input).eq("id", id)
  if (error) throw error
}

export type PetInput = Omit<Pet, "id" | "created_at" | "care_notes" | "tag_color"> & {
  care_notes?: CareNotes
  tag_color?: TagColor | null
}

export async function createPet(input: PetInput): Promise<Pet> {
  const { data, error } = await getSupabase()
    .from("pets")
    .insert({ care_notes: {}, tag_color: input.avatar_color, ...input })
    .select()
    .single()
  if (error) throw error
  return data as Pet
}

export async function updatePet(id: string, input: Partial<PetInput>): Promise<void> {
  const { error } = await getSupabase().from("pets").update(input).eq("id", id)
  if (error) throw error
}

/** Which customer owns this pet (for links like /customers?pet=...). */
export async function getPetOwnerId(petId: string): Promise<string | null> {
  const { data, error } = await getSupabase().from("pets").select("customer_id").eq("id", petId).maybeSingle()
  if (error) throw error
  return (data?.customer_id as string | undefined) ?? null
}
