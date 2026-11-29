"use client"

import { Check } from "lucide-react"
import { useState } from "react"

import { SegmentedControl } from "@/components/common/segmented-control"
import type { BookingSetup } from "@/lib/bookings"
import type { BillLine } from "@/lib/checkout"
import { formatMoney } from "@/lib/format"
import { SIZE_LABEL, type PetSize } from "@/lib/pets"
import { cn } from "@/lib/utils"

type Category = "bath" | "hotel" | "addon" | "product" | "other"
const CATEGORIES: { value: Category; label: string }[] = [
  { value: "bath", label: "Bath" },
  { value: "hotel", label: "Hotel" },
  { value: "other", label: "Other services" },
  { value: "addon", label: "Add-ons" },
  { value: "product", label: "Products" },
]

/** Bath and Hotel need a dog size; "Other services" replaces them for everything else (e.g. cats). */
function categoriesFor(size: CheckoutSize) {
  return CATEGORIES.filter((c) => (size === "other" ? c.value !== "bath" && c.value !== "hotel" : c.value !== "other"))
}

export type CatalogItem = { key: string; name: string; note?: string; price: number; description: string; kind: "service" | "product"; service_id: string | null }

/** The size row in Checkout: Small, Medium, Large, or "Other services". */
export type CheckoutSize = Exclude<PetSize, "cat"> | "other"

const SIZE_CHOICES: { value: CheckoutSize; label: string }[] = [
  { value: "small", label: SIZE_LABEL.small },
  { value: "medium", label: SIZE_LABEL.medium },
  { value: "large", label: SIZE_LABEL.large },
  { value: "other", label: "Other services" },
]

/** All items for a size and category, from the price list in Settings. */
function itemsFor(setup: BookingSetup, size: CheckoutSize, category: Category): CatalogItem[] {
  if (category === "other") {
    return setup.services
      .filter((s) => s.kind === "other")
      .map((s) => ({ key: `svc:${s.id}`, name: s.name, price: Number(s.price), description: s.name, kind: "service" as const, service_id: s.id }))
  }
  if (size === "other" && (category === "bath" || category === "hotel")) return []
  if (category === "bath") {
    return setup.services
      .filter((s) => s.kind === "bath" && s.size === size)
      .map((s) => ({ key: `svc:${s.id}`, name: s.name, note: s.duration_min ? `${s.duration_min} min` : undefined, price: Number(s.price), description: s.name, kind: "service" as const, service_id: s.id }))
  }
  if (category === "hotel") {
    const seen = new Set<string>()
    return setup.rooms
      .filter((r) => r.room_type.code === size && !seen.has(r.room_type.code) && seen.add(r.room_type.code))
      .map((r) => ({
        key: `room:${r.room_type.code}`,
        name: r.room_type.label,
        note: "per night",
        price: Number(r.room_type.price_per_night),
        description: `Hotel · ${r.room_type.label} (per night)`,
        kind: "service" as const,
        service_id: null,
      }))
  }
  return setup.services
    .filter((s) => s.kind === category)
    .map((s) => ({
      key: `svc:${s.id}`,
      name: s.name,
      price: Number(s.price),
      description: s.name,
      kind: category === "product" ? ("product" as const) : ("service" as const),
      service_id: s.id,
    }))
}

/** Left side of Checkout: size, category chips and item cards (tap to add, blue check when added). */
export function ItemCatalog({
  setup,
  size,
  onSizeChange,
  lines,
  onToggle,
  stock,
}: {
  setup: BookingSetup
  size: CheckoutSize
  onSizeChange: (size: CheckoutSize) => void
  lines: BillLine[]
  onToggle: (item: CatalogItem) => void
  /** Sellable stock per product id (products only) */
  stock?: Map<string, number>
}) {
  const [picked, setPicked] = useState<Category>("bath")
  const shownCategories = categoriesFor(size)
  // If the picked category isn't offered for this size, show the first one that is
  const category = shownCategories.some((c) => c.value === picked) ? picked : shownCategories[0].value
  const setCategory = setPicked
  const items = itemsFor(setup, size, category)
  const added = new Set(lines.map((l) => l.key))

  return (
    <div className="flex flex-col gap-4">
      <SegmentedControl
        label="Pet size"
        value={size}
        onChange={onSizeChange}
        options={SIZE_CHOICES}
      />
      <div role="tablist" aria-label="Category" className="flex flex-wrap gap-2">
        {shownCategories.map((c) => (
          <button
            key={c.value}
            type="button"
            role="tab"
            aria-selected={category === c.value}
            onClick={() => setCategory(c.value)}
            className={cn(
              "h-11 rounded-full border px-5 text-[14px] font-semibold transition-colors",
              category === c.value ? "border-transparent bg-accent text-accent-foreground" : "border-border bg-card"
            )}
          >
            {c.label}
          </button>
        ))}
      </div>
      {items.length === 0 ? (
        <p className="rounded-xl border border-border bg-card p-5 text-[14px] text-muted-foreground">
          {category === "other"
            ? "No other services yet. Add them in Settings › Services & Prices › Other services."
            : `Nothing in this category${size !== "other" && (category === "bath" || category === "hotel") ? ` for ${SIZE_LABEL[size].toLowerCase()}` : ""}. Prices are set in Settings.`}
        </p>
      ) : (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
          {items.map((item) => {
            const on = added.has(item.key)
            const left = item.kind === "product" && item.service_id ? (stock?.get(item.service_id) ?? 0) : null
            const out = left !== null && left <= 0 && !on
            return (
              <button
                key={item.key}
                type="button"
                aria-pressed={on}
                disabled={out}
                onClick={() => onToggle(item)}
                className={cn(
                  "relative flex min-h-[92px] flex-col items-start justify-between rounded-xl border-2 bg-card p-3.5 text-left transition-colors",
                  on ? "border-primary" : "border-border",
                  out && "opacity-50"
                )}
              >
                {on ? (
                  <span className="absolute top-2.5 right-2.5 flex size-6 items-center justify-center rounded-full bg-primary text-primary-foreground">
                    <Check className="size-4" strokeWidth={3} />
                  </span>
                ) : null}
                <span className="pr-7 text-[15px] leading-5 font-semibold">{item.name}</span>
                <span className="flex w-full items-baseline justify-between gap-2">
                  <span className="text-[15px] font-bold">{formatMoney(item.price)}</span>
                  {left !== null ? (
                    <span className={cn("text-[12px]", left <= 0 ? "font-semibold text-danger" : "text-muted-foreground")}>
                      {left <= 0 ? "Out of stock" : `${left} in stock`}
                    </span>
                  ) : item.note ? (
                    <span className="text-[12px] text-muted-foreground">{item.note}</span>
                  ) : null}
                </span>
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
