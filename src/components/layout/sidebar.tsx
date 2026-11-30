"use client"

import { Lock } from "lucide-react"
import Link from "next/link"
import { usePathname } from "next/navigation"

import { ShopLogo } from "@/components/layout/shop-logo"
import { StaffAvatar } from "@/components/staff/staff-avatar"
import { useStaff } from "@/components/staff/staff-provider"
import { Button } from "@/components/ui/button"
import { NAV_ITEMS, isActive } from "@/lib/nav"
import { cn } from "@/lib/utils"

/** iPad / desktop sidebar (220px). Hidden below 768px, where the bottom tab bar is used. */
export function Sidebar() {
  const pathname = usePathname()
  const { staff, isOwner, lock } = useStaff()
  const items = NAV_ITEMS.filter((item) => !item.ownerOnly || isOwner)

  return (
    <aside className="hidden w-[220px] shrink-0 flex-col border-r border-border bg-card md:flex">
      <div className="flex flex-col items-center px-4 pt-8 pb-6 text-center">
        <ShopLogo size={84} />
        <p className="mt-3 text-[16px] font-bold">Joey&apos;s Pet Studio</p>
        <p className="mt-0.5 text-[12px] text-muted-foreground">Pet Boarding · Bath</p>
      </div>

      <nav aria-label="Main" className="flex flex-col gap-1 px-3">
        {items.map((item) => {
          const active = isActive(item, pathname)
          const Icon = item.icon
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex h-[46px] items-center gap-3 rounded-lg border border-transparent px-3 text-[15px]",
                active ? "bg-accent font-bold text-accent-foreground" : "font-medium text-foreground"
              )}
            >
              <Icon className={cn("size-5", !active && "text-muted-foreground")} strokeWidth={1.75} />
              {item.label}
            </Link>
          )
        })}
      </nav>

      {/* Who is signed in + Lock */}
      <div className="mt-auto flex items-center gap-3 border-t border-border px-4 py-4">
        <StaffAvatar name={staff.name} size={38} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[14px] font-semibold">{staff.name}</p>
          <p className="text-[12px] text-muted-foreground">{isOwner ? "Owner" : "Staff"}</p>
        </div>
        <Button variant="outline" size="icon" onClick={lock} aria-label="Lock" className="bg-card">
          <Lock className="size-5 text-muted-foreground" strokeWidth={1.75} />
        </Button>
      </div>
    </aside>
  )
}
