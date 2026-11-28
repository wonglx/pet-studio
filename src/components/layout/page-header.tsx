import { PhoneHomeActions } from "@/components/layout/phone-home-actions"
import { NewBookingButton } from "@/components/layout/new-booking-button"

type PageHeaderProps = {
  title: string
  subtitle?: React.ReactNode
  /** Extra buttons on the right (before New Booking) */
  actions?: React.ReactNode
  /** Show the "New Booking" button (Home, Bookings, Pet Hotel). */
  showNewBooking?: boolean
  /** Show Lock + Settings buttons on phones (the tab bar has no Settings tab). */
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
  actions,
}: PageHeaderProps) {
  return (
    <header className="flex items-start justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-page-title">{title}</h1>
        {subtitle ? <p className="mt-1 text-[14px] text-muted-foreground">{subtitle}</p> : null}
      </div>

      <div className="flex shrink-0 items-center gap-2">
        {actions}
        {showPhoneSettings ? <PhoneHomeActions /> : null}

        {showNewBooking ? <NewBookingButton /> : null}
      </div>
    </header>
  )
}
