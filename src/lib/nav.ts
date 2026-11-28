import {
  CalendarDays,
  Home,
  Hotel,
  Receipt,
  Settings,
  Users,
  type LucideIcon,
} from "lucide-react"

export type NavItem = {
  href: string
  label: string
  /** Shorter label for the phone tab bar */
  shortLabel?: string
  icon: LucideIcon
  /** Hidden from the phone tab bar (Settings opens from the Home header there) */
  desktopOnly?: boolean
  /** Only shown when the owner is signed in */
  ownerOnly?: boolean
}

export const NAV_ITEMS: NavItem[] = [
  { href: "/", label: "Home", icon: Home },
  { href: "/bookings", label: "Bookings", icon: CalendarDays },
  { href: "/hotel", label: "Pet Hotel", shortLabel: "Hotel", icon: Hotel },
  { href: "/customers", label: "Customers", icon: Users },
  { href: "/checkout", label: "Checkout", icon: Receipt },
  { href: "/settings", label: "Settings", icon: Settings, desktopOnly: true, ownerOnly: true },
]

/** True when `pathname` is this nav item's page (or a page inside it). */
export function isActive(item: NavItem, pathname: string) {
  if (item.href === "/") return pathname === "/"
  return pathname === item.href || pathname.startsWith(item.href + "/")
}
