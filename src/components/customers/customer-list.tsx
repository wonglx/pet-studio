"use client"

import { ChevronRight, Plus, Search } from "lucide-react"
import { useMemo, useState } from "react"

import { TagPill } from "@/components/common/tag-pill"
import { PetAvatar } from "@/components/pets/pet-avatar"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { MEMBER_LABEL, type CustomerListItem } from "@/lib/customers"
import { formatPhone, phoneSearchText } from "@/lib/phone"
import { cn } from "@/lib/utils"

type Props = {
  customers: CustomerListItem[] | null
  /** Database error message, shown small to help find the cause */
  loadError: string | null
  selectedId: string | null
  onSelect: (customerId: string) => void
  onAdd: () => void
}

/** Searchable customer list (name, phone or pet name) with a "+" to add a customer. */
export function CustomerList({ customers, loadError, selectedId, onSelect, onAdd }: Props) {
  const [query, setQuery] = useState("")

  const shown = useMemo(() => {
    const all = customers ?? []
    const q = query.trim().toLowerCase()
    if (!q) return all
    const qDigits = q.replace(/\D/g, "")
    return all.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.pets.some((p) => p.name.toLowerCase().includes(q)) ||
        (qDigits.length >= 3 && phoneSearchText(c.phone_e164).includes(qDigits))
    )
  }, [customers, query])

  return (
    <section className="flex min-h-0 flex-col rounded-xl border border-border bg-card">
      <div className="flex items-center gap-2 p-3">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-[18px] -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            aria-label="Search customers"
            placeholder="Name, phone or pet"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="bg-muted pl-10"
          />
        </div>
        <Button size="icon-round" onClick={onAdd} aria-label="Add customer">
          <Plus className="size-5" strokeWidth={2} />
        </Button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {loadError ? (
          <p className="m-3 rounded-lg bg-danger-soft px-3.5 py-3 text-[13px] text-danger">
            Could not load customers. Check the internet connection and reload.
            <span className="mt-1 block text-[12px] opacity-80">Details: {loadError}</span>
          </p>
        ) : customers === null ? (
          <p className="px-4 py-6 text-[14px] text-muted-foreground">Loading…</p>
        ) : shown.length === 0 ? (
          <p className="px-4 py-6 text-[14px] text-muted-foreground">
            {query ? "No customer matches this search." : "No customers yet. Tap + to add one."}
          </p>
        ) : (
          <ul>
            {shown.map((c) => {
              const firstPet = c.pets[0]
              const selected = c.id === selectedId
              return (
                <li key={c.id} className="border-t border-line-soft first:border-t-0">
                  <button
                    type="button"
                    onClick={() => onSelect(c.id)}
                    aria-current={selected ? "true" : undefined}
                    className={cn(
                      "flex min-h-[64px] w-full items-center gap-3 px-3 py-2.5 text-left transition-colors",
                      selected ? "bg-accent" : "active:bg-muted"
                    )}
                  >
                    {firstPet ? (
                      <PetAvatar name={firstPet.name} icon={firstPet.avatar_icon} color={firstPet.avatar_color} size={42} />
                    ) : (
                      <PetAvatar name={c.name} icon="initial" color="grey" size={42} />
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1.5">
                        <span className="truncate text-[15px] font-semibold">{c.name}</span>
                        {c.member_level !== "none" ? (
                          <TagPill tone="accent" className="px-2 py-0.5 text-[11px]">
                            {MEMBER_LABEL[c.member_level]}
                          </TagPill>
                        ) : null}
                      </span>
                      <span className="block truncate text-[13px] text-muted-foreground">
                        {formatPhone(c.phone_e164)}
                        {c.pets.length ? ` · ${c.pets.map((p) => p.name).join(", ")}` : ""}
                      </span>
                    </span>
                    <ChevronRight className="size-5 shrink-0 text-line-strong md:hidden" />
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </section>
  )
}
