import { ComingSoon } from "@/components/layout/coming-soon"
import { PageHeader } from "@/components/layout/page-header"

export const metadata = { title: "Bookings · Joey's Pet Studio" }

export default function BookingsPage() {
  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Bookings" showNewBooking />
      <ComingSoon step={5}>Week strip and day calendar with one column per staff member.</ComingSoon>
    </div>
  )
}
