"use client"

import { Plus, Search } from "lucide-react"
import { useMemo, useState } from "react"

import { TagPill } from "@/components/common/tag-pill"
import { PetAvatar } from "@/components/pets/pet-avatar"
import { Input } from "@/components/ui/input"
import type { PickPet } from "@/lib/bookings"
import { MEMBER_LABEL } from "@/lib/customers"
import { formatPhone, phoneSearchText } from "@/lib/phone"
import { klDate } from "@/lib/time"
import { cn } from "@/lib/utils"

type Tab = "recent" | "new" | "birthdays" | "az"
const TABS: { value: Tab; label: string }[] = [
  { value: "recent", label: "Recent" },
  { value: "new", label: "New" },
  { value: "birthdays", label: "Birthdays" },
  { value: "az", label: "A–Z" },
]

/** ① Choose pet: search (pet, owner, phone), tabs, list, "+ New pet / customer". */
export function PetPicker({
  pets,
  recentIds,
  selectedId,
  onSelect,
  onAddNew,
}: {
  pets: PickPet[] | null
  recentIds: string[]
  selectedId: string | null
  onSelect: (pet: PickPet) => void
  onAddNew: () => void
}) {
  const [query, setQuery] = useState("")
  const [tab, setTab] = useState<Tab>("recent")

  const shown = useMemo(() => {
    const all = pets ?? []
    const q = query.trim().toLowerCase()
    if (q) {
      const digits = q.replace(/\D/g, "")
      return all.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.customer.name.toLowerCase().includes(q) ||
          (digits.length >= 3 && phoneSearchText(p.customer.phone_e164).includes(digits))
      )
    }
    if (tab === "az") return all
    if (tab === "new") return [...all].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 30)
    if (tab === "birthdays") {
      const month = klDate().slice(5, 7)
      return all
        .filter((p) => p.birth_date?.slice(5, 7) === month)
        .sort((a, b) => (a.birth_date ?? "").slice(8).localeCompare((b.birth_date ?? "").slice(8)))
    }
    // Recent: pets from the latest bookings, then everyone else A–Z
    const rank = new Map(recentIds.map((id, i) => [id, i]))
    return [...all].sort((a, b) => (rank.get(a.id) ?? 1e9) - (rank.get(b.id) ?? 1e9) || a.name.localeCompare(b.name))
  }, [pets, query, tab, recentIds])

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-[18px] -translate-y-1/2 text-muted-foreground" />
        <Input
          type="search"
          aria-label="Search pets"
          placeholder="Pet name, owner or phone"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="bg-muted pl-10"
        />
      </div>
      {!query ? (
        <div role="tablist" aria-label="Pet list" className="flex gap-1">
          {TABS.map((t) => (
            <button
              key={t.value}
              type="button"
              role="tab"
              aria-selected={tab === t.value}
              onClick={() => setTab(t.value)}
              className={cn(
                "h-11 flex-1 rounded-full text-[13px] font-semibold transition-colors",
                tab === t.value ? "bg-accent text-accent-foreground" : "text-muted-foreground"
              )}
            >
              {t.label}
            </button>
          ))}
        </div>
      ) : null}

      <ul className="-mx-1 min-h-0 flex-1 overflow-y-auto px-1">
        {pets === null ? (
          <li className="py-4 text-[14px] text-muted-foreground">Loading…</li>
        ) : shown.length === 0 ? (
          <li className="py-4 text-[14px] text-muted-foreground">
            {query ? "No pet matches this search." : tab === "birthdays" ? "No birthdays this month." : "No pets yet."}
          </li>
        ) : (
          shown.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                onClick={() => onSelect(p)}
                aria-pressed={p.id === selectedId}
                className={cn(
                  "flex min-h-[60px] w-full items-center gap-3 rounded-lg px-2 py-2 text-left transition-colors",
                  p.id === selectedId ? "bg-accent" : "active:bg-muted"
                )}
              >
                <PetAvatar name={p.name} icon={p.avatar_icon} color={p.avatar_color} size={40} />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5">
                    <span className="truncate text-[15px] font-semibold">{p.name}</span>
                    {p.customer.member_level !== "none" ? (
                      <TagPill tone="accent" className="px-2 py-0.5 text-[11px]">
                        {MEMBER_LABEL[p.customer.member_level]}
                      </TagPill>
                    ) : null}
                  </span>
                  <span className="block truncate text-[12px] text-muted-foreground">
                    {p.breed ? `${p.breed} · ` : ""}
                    {p.customer.name} · {formatPhone(p.customer.phone_e164)}
                  </span>
                </span>
              </button>
            </li>
          ))
        )}
      </ul>

      <button
        type="button"
        onClick={onAddNew}
        className="flex h-11 items-center justify-center gap-1.5 rounded-lg border border-dashed border-line-strong text-[14px] font-semibold text-primary"
      >
        <Plus className="size-4" strokeWidth={2.5} /> New pet / customer
      </button>
    </div>
  )
}
