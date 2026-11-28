import { ComingSoon } from "@/components/layout/coming-soon"
import { PageHeader } from "@/components/layout/page-header"

export const metadata = { title: "Home · Joey's Pet Studio" }

export default function HomePage() {
  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Home" showNewBooking showPhoneSettings />
      <ComingSoon step={10}>Greeting, today&apos;s stats, today&apos;s bookings and hotel rooms.</ComingSoon>
    </div>
  )
}
