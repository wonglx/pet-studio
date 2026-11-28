import { ComingSoon } from "@/components/layout/coming-soon"
import { PageHeader } from "@/components/layout/page-header"
import { OwnerOnly } from "@/components/staff/owner-only"

export const metadata = { title: "Settings · Joey's Pet Studio" }

// Behind the PIN: nothing is drawn until a staff member is unlocked (StaffProvider),
// so Next.js can't pre-check this screen for instant navigation. See docs: instant-navigation.
export const instant = false

export default function SettingsPage() {
  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Settings" />
      <OwnerOnly>
        <ComingSoon step={8}>Shop details, opening hours, prices, rooms, staff and WhatsApp.</ComingSoon>
      </OwnerOnly>
    </div>
  )
}
