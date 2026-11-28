import Link from "next/link"
import { Plus, Settings } from "lucide-react"

import { Button } from "@/components/ui/button"

type PageHeaderProps = {
  title: string
  subtitle?: React.ReactNode
  /** Show the "New Booking" button (Home, Bookings, Pet Hotel). */
  showNewBooking?: boolean
  /** Show a Settings button on phones (the tab bar has no Settings tab). */
  showPhoneSettings?: boolean
}

/**
 * Page title row. On iPad: title on the left, "New Booking" on the right.
 * On phones: title + round blue "+" button.
 */
export function PageHeader({
  title,
  subtitle,
  showNewBooking = false,
  showPhoneSettings = false,
}: PageHeaderProps) {
  return (
    <header className="flex items-start justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-page-title">{title}</h1>
        {subtitle ? <p className="mt-1 text-[14px] text-muted-foreground">{subtitle}</p> : null}
      </div>

      <div className="flex shrink-0 items-center gap-2">
        {showPhoneSettings ? (
          <Button asChild variant="secondary" size="icon-round" className="md:hidden">
            <Link href="/settings" aria-label="Settings">
              <Settings className="size-5" strokeWidth={1.75} />
            </Link>
          </Button>
        ) : null}

        {showNewBooking ? (
          <>
            {/* iPad: full button. The New Booking modal arrives in build step 5. */}
            <Button className="hidden md:inline-flex">
              <Plus className="size-5" strokeWidth={2} />
              New Booking
            </Button>
            {/* Phone: round "+" */}
            <Button size="icon-round" className="md:hidden" aria-label="New Booking">
              <Plus className="size-6" strokeWidth={2} />
            </Button>
          </>
        ) : null}
      </div>
    </header>
  )
}
