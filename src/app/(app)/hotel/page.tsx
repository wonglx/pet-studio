import { ComingSoon } from "@/components/layout/coming-soon"
import { PageHeader } from "@/components/layout/page-header"

export const metadata = { title: "Pet Hotel · Joey's Pet Studio" }

// Behind the PIN: nothing is drawn until a staff member is unlocked (StaffProvider),
// so Next.js can't pre-check this screen for instant navigation. See docs: instant-navigation.
export const instant = false

export default function PetHotelPage() {
  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Pet Hotel" showNewBooking />
      <ComingSoon step={6}>Room timeline for the week, with a live now line.</ComingSoon>
    </div>
  )
}
