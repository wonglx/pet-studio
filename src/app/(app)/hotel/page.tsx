import { ComingSoon } from "@/components/layout/coming-soon"
import { PageHeader } from "@/components/layout/page-header"

export const metadata = { title: "Pet Hotel · Joey's Pet Studio" }

export default function PetHotelPage() {
  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Pet Hotel" showNewBooking />
      <ComingSoon step={6}>Room timeline for the week, with a live now line.</ComingSoon>
    </div>
  )
}
