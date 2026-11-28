"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"

import { NAV_ITEMS, isActive } from "@/lib/nav"
import { cn } from "@/lib/utils"

/** Phone tab bar (below 768px). 82px tall plus the iPhone home-indicator area. */
export function BottomTabBar() {
  const pathname = usePathname()
  const items = NAV_ITEMS.filter((item) => !item.desktopOnly)

  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <ul className="grid h-[82px] grid-cols-5">
        {items.map((item) => {
          const active = isActive(item, pathname)
          const Icon = item.icon
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-full flex-col items-center justify-center gap-1 text-[11px] font-medium",
                  active ? "text-primary" : "text-muted-foreground"
                )}
              >
                <Icon className="size-6" strokeWidth={1.75} />
                {item.shortLabel ?? item.label}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
