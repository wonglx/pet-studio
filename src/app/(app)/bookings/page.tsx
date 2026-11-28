import { ComingSoon } from "@/components/layout/coming-soon"
import { PageHeader } from "@/components/layout/page-header"

export const metadata = { title: "Bookings · Joey's Pet Studio" }

// Behind the PIN: nothing is drawn until a staff member is unlocked (StaffProvider),
// so Next.js can't pre-check this screen for instant navigation. See docs: instant-navigation.
export const instant = false

export default function BookingsPage() {
  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Bookings" showNewBooking />
      <ComingSoon step={5}>Week strip and day calendar with one column per staff member.</ComingSoon>
    </div>
  )
}
