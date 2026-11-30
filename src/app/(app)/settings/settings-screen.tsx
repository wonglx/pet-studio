"use client"

import { ChevronLeft, ChevronRight } from "lucide-react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { useEffect } from "react"

import { PageHeader } from "@/components/layout/page-header"
import { DataBackupSection } from "@/components/settings/data-backup"
import { HotelRoomsSection } from "@/components/settings/hotel-rooms"
import { OpeningHoursSection } from "@/components/settings/opening-hours"
import { PaymentMethodsSection } from "@/components/settings/payment-methods"
import { ReceiptsSection } from "@/components/settings/receipts"
import { ServicesPricesSection } from "@/components/settings/services-prices"
import { ShopDetailsSection } from "@/components/settings/shop-details"
import { StaffPinSection } from "@/components/settings/staff-pin"
import { StockSection } from "@/components/settings/stock"
import { WhatsAppSection } from "@/components/settings/whatsapp"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

const GROUPS = [
  [
    { id: "shop", label: "Shop details", Section: ShopDetailsSection },
    { id: "hours", label: "Opening hours", Section: OpeningHoursSection },
  ],
  [
    { id: "prices", label: "Services & Prices", Section: ServicesPricesSection },
    { id: "stock", label: "Stock", Section: StockSection },
    { id: "rooms", label: "Hotel rooms", Section: HotelRoomsSection },
    { id: "staff", label: "Staff & PIN", Section: StaffPinSection },
  ],
  [
    { id: "whatsapp", label: "WhatsApp messages", Section: WhatsAppSection },
    { id: "payments", label: "Payment methods", Section: PaymentMethodsSection },
    { id: "receipts", label: "Receipts", Section: ReceiptsSection },
    { id: "data", label: "Data & backup", Section: DataBackupSection },
  ],
]
const ALL = GROUPS.flat()

/** iPad Settings style: grouped menu (text + chevron) on the left, the chosen page on the right. */
export function SettingsScreen() {
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const chosen = ALL.find((s) => s.id === params.get("section")) ?? null
  const go = (id: string | null) => router.replace(id ? `${pathname}?section=${id}` : pathname, { scroll: false })

  // iPad: open the first page when nothing is chosen
  useEffect(() => {
    if (!chosen && window.matchMedia("(min-width: 768px)").matches) go("shop")
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chosen])

  const shown = chosen ?? ALL[0]
  return (
    <div className="flex flex-col gap-4">
      <div className={cn(chosen && "max-md:hidden")}>
        <PageHeader title="Settings" />
      </div>
      <div className="grid gap-6 md:grid-cols-[260px_minmax(0,1fr)] md:items-start">
        <nav aria-label="Settings" className={cn("flex flex-col gap-4 md:sticky md:top-0", chosen && "max-md:hidden")}>
          {GROUPS.map((group, i) => (
            <ul key={i} className="overflow-hidden rounded-xl border border-border bg-card">
              {group.map((s) => {
                const active = s.id === chosen?.id
                return (
                  <li key={s.id} className="border-t border-line-soft first:border-t-0">
                    <button
                      type="button"
                      onClick={() => go(s.id)}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "flex h-12 w-full items-center justify-between px-4 text-left text-[15px] transition-colors",
                        active ? "bg-accent font-semibold text-accent-foreground" : "active:bg-muted"
                      )}
                    >
                      {s.label}
                      <ChevronRight className={cn("size-4", active ? "text-accent-foreground" : "text-line-strong")} />
                    </button>
                  </li>
                )
              })}
            </ul>
          ))}
        </nav>

        <div className={cn("min-w-0", !chosen && "max-md:hidden")}>
          <Button variant="ghost" onClick={() => go(null)} className="-ml-2 mb-2 text-primary md:hidden">
            <ChevronLeft className="size-5" /> Settings
          </Button>
          <h2 className="mb-4 text-section-title">{shown.label}</h2>
          <shown.Section key={shown.id} />
        </div>
      </div>
    </div>
  )
}
