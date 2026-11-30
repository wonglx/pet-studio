"use client"

import { CalendarPlus, ChevronLeft, MessageCircle, Pencil, Plus, Receipt } from "lucide-react"
import Link from "next/link"
import { useEffect, useState } from "react"

import { TagPill } from "@/components/common/tag-pill"
import { CustomerFormDialog } from "@/components/customers/customer-form-dialog"
import { VisitHistory } from "@/components/customers/visit-history"
import { CareNotesDialog } from "@/components/pets/care-notes-dialog"
import { PetAvatar } from "@/components/pets/pet-avatar"
import { PetFormDialog } from "@/components/pets/pet-form-dialog"
import { Button } from "@/components/ui/button"
import {
  MEMBER_LABEL,
  getCustomerStats,
  getPetVisits,
  type CustomerDetail,
  type CustomerStats,
  type Visit,
} from "@/lib/customers"
import { formatMoney } from "@/lib/format"
import { CARE_NOTE_FIELDS, petSummary, type Pet } from "@/lib/pets"
import { formatPhone, whatsappLink } from "@/lib/phone"
import { cn } from "@/lib/utils"

type Props = {
  customer: CustomerDetail
  selectedPetId: string | null
  onSelectPet: (petId: string) => void
  /** Reload after something was saved. */
  onChanged: (selectPetId?: string) => void
  /** Phone only: back to the list */
  onBack: () => void
}

/** Right side of Customers: pet header, owner's pets, Owner + Care notes cards, visit history. */
export function CustomerProfile({ customer, selectedPetId, onSelectPet, onChanged, onBack }: Props) {
  const pet = customer.pets.find((p) => p.id === selectedPetId) ?? customer.pets[0] ?? null
  const [stats, setStats] = useState<CustomerStats | "error" | null>(null)
  const [visits, setVisits] = useState<Visit[] | null>(null)
  const [dialog, setDialog] = useState<"customer" | "newPet" | "editPet" | "care" | null>(null)

  useEffect(() => {
    let cancelled = false
    getCustomerStats(customer.id)
      .then((s) => !cancelled && setStats(s))
      .catch(() => !cancelled && setStats("error"))
    return () => {
      cancelled = true
    }
  }, [customer.id])

  const petId = pet?.id ?? null
  useEffect(() => {
    let cancelled = false
    if (!petId) return
    getPetVisits(petId)
      .then((v) => !cancelled && setVisits(v))
      .catch(() => !cancelled && setVisits([]))
    return () => {
      cancelled = true
      setVisits(null)
    }
  }, [petId])

  const close = () => setDialog(null)

  return (
    <div className="flex flex-col gap-4">
      <Button variant="ghost" onClick={onBack} className="-ml-2 self-start text-primary md:hidden">
        <ChevronLeft className="size-5" />
        Customers
      </Button>

      {pet ? (
        <PetHeader pet={pet} phone={customer.phone_e164} onEdit={() => setDialog("editPet")} />
      ) : (
        <section className="flex flex-col items-center gap-3 rounded-xl border border-border bg-card p-6 text-center">
          <p className="text-section-title">{customer.name}</p>
          <p className="text-[14px] text-muted-foreground">No pets yet.</p>
          <Button onClick={() => setDialog("newPet")}>
            <Plus className="size-5" /> Add pet
          </Button>
        </section>
      )}

      {/* The owner's pets */}
      <section aria-label={`${customer.name}'s pets`} className="flex flex-col gap-2">
        <h2 className="section-label">{customer.name}&apos;s pets</h2>
        <div className="flex flex-wrap gap-2">
          {customer.pets.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => onSelectPet(p.id)}
              aria-pressed={p.id === pet?.id}
              className={cn(
                "flex h-11 items-center gap-2 rounded-full border pr-4 pl-1.5 text-[14px] font-semibold transition-colors",
                p.id === pet?.id
                  ? "border-transparent bg-accent text-accent-foreground"
                  : "border-border bg-card text-foreground"
              )}
            >
              <PetAvatar name={p.name} icon={p.avatar_icon} color={p.avatar_color} size={32} />
              {p.name}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setDialog("newPet")}
            className="flex h-11 items-center gap-1.5 rounded-full border border-dashed border-line-strong px-4 text-[14px] font-semibold text-primary"
          >
            <Plus className="size-4" strokeWidth={2.5} /> Add pet
          </button>
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <OwnerCard customer={customer} stats={stats} onEdit={() => setDialog("customer")} />
        {pet ? <CareNotesCard pet={pet} onEdit={() => setDialog("care")} /> : null}
      </div>

      {pet ? <VisitHistory visits={visits} /> : null}

      <CustomerFormDialog
        open={dialog === "customer"}
        onOpenChange={(o) => !o && close()}
        customer={customer}
        onSaved={() => {
          close()
          onChanged()
        }}
      />
      <PetFormDialog
        open={dialog === "newPet" || dialog === "editPet"}
        onOpenChange={(o) => !o && close()}
        customerId={customer.id}
        ownerName={customer.name}
        pet={dialog === "editPet" ? pet : null}
        onSaved={(savedId) => {
          close()
          onChanged(savedId)
        }}
      />
      {pet ? (
        <CareNotesDialog
          open={dialog === "care"}
          onOpenChange={(o) => !o && close()}
          pet={pet}
          onSaved={() => {
            close()
            onChanged()
          }}
        />
      ) : null}
    </div>
  )
}

function PetHeader({ pet, phone, onEdit }: { pet: Pet; phone: string; onEdit: () => void }) {
  return (
    <section className="relative flex flex-col items-center gap-4 rounded-xl border border-border bg-card p-5 text-center md:flex-row md:items-start md:text-left">
      <PetAvatar name={pet.name} icon={pet.avatar_icon} color={pet.avatar_color} size={72} />
      <div className="min-w-0 flex-1">
        <h2 className="text-[22px] leading-7 font-bold">{pet.name}</h2>
        <p className="mt-0.5 text-[14px] text-muted-foreground">{petSummary(pet)}</p>
        <div className="mt-2.5 flex flex-wrap justify-center gap-1.5 md:justify-start">
          {pet.allergies ? <TagPill tone="danger">Allergy: {pet.allergies}</TagPill> : null}
          {pet.behaviour_notes ? <TagPill tone="warn">{pet.behaviour_notes}</TagPill> : null}
          {pet.neutered ? <TagPill tone="neutral">Neutered</TagPill> : null}
        </div>
        <div className="mt-4 flex flex-wrap justify-center gap-2 md:justify-start">
          <Button asChild variant="secondary">
            <a href={whatsappLink(phone)} target="_blank" rel="noreferrer">
              <MessageCircle className="size-[18px]" /> WhatsApp
            </a>
          </Button>
          <Button asChild variant="secondary">
            <Link href={`/checkout?pet=${pet.id}`}>
              <Receipt className="size-[18px]" /> Checkout
            </Link>
          </Button>
          <Button asChild>
            <Link href={`/bookings?new=1&pet=${pet.id}`}>
              <CalendarPlus className="size-[18px]" /> New Booking
            </Link>
          </Button>
        </div>
      </div>
      <Button
        variant="ghost"
        size="icon"
        onClick={onEdit}
        aria-label={`Edit ${pet.name}`}
        className="absolute top-3 right-3 text-primary"
      >
        <Pencil className="size-5" strokeWidth={1.75} />
      </Button>
    </section>
  )
}

function CardHeader({ title, onEdit, editLabel }: { title: string; onEdit: () => void; editLabel: string }) {
  return (
    <div className="flex items-center justify-between pl-5">
      <h2 className="section-label">{title}</h2>
      <Button variant="ghost" onClick={onEdit} aria-label={editLabel} className="text-primary">
        Edit
      </Button>
    </div>
  )
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 border-t border-line-soft px-5 py-2.5 text-[14px]">
      <span className="shrink-0 text-muted-foreground">{label}</span>
      <span className="min-w-0 text-right break-words">{children}</span>
    </div>
  )
}

function OwnerCard({
  customer,
  stats,
  onEdit,
}: {
  customer: CustomerDetail
  stats: CustomerStats | "error" | null
  onEdit: () => void
}) {
  const loaded = stats && stats !== "error" ? stats : null
  return (
    <section className="rounded-xl border border-border bg-card pt-1 pb-2">
      <CardHeader title="Owner" onEdit={onEdit} editLabel="Edit owner" />
      <Row label="Name">{customer.name}</Row>
      <Row label="Phone">
        <a href={`tel:${customer.phone_e164}`} className="text-primary">
          {formatPhone(customer.phone_e164)}
        </a>
      </Row>
      <Row label="Member">{MEMBER_LABEL[customer.member_level]}</Row>
      <Row label="Points">{customer.points.toLocaleString("en-MY")}</Row>
      <Row label="Total spent">{loaded ? formatMoney(loaded.totalSpent) : stats === "error" ? "—" : "…"}</Row>
      {loaded && loaded.noShows > 0 ? (
        <Row label="No-shows">
          <TagPill tone="warn">{loaded.noShows === 1 ? "1 no-show" : `${loaded.noShows} no-shows`}</TagPill>
        </Row>
      ) : null}
      {loaded && loaded.lates > 0 ? (
        <Row label="Late">
          <TagPill tone="warn">{loaded.lates === 1 ? "Late 1 time" : `Late ${loaded.lates} times`}</TagPill>
        </Row>
      ) : null}
      {customer.notes ? <Row label="Notes">{customer.notes}</Row> : null}
    </section>
  )
}

function CareNotesCard({ pet, onEdit }: { pet: Pet; onEdit: () => void }) {
  return (
    <section className="rounded-xl border border-border bg-card pt-1 pb-2">
      <CardHeader title="Care notes" onEdit={onEdit} editLabel="Edit care notes" />
      {CARE_NOTE_FIELDS.map(({ key, label }) => (
        <Row key={key} label={label}>
          {pet.care_notes?.[key] || <span className="text-muted-foreground">—</span>}
        </Row>
      ))}
    </section>
  )
}
