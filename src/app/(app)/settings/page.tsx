import { ComingSoon } from "@/components/layout/coming-soon"
import { PageHeader } from "@/components/layout/page-header"

export const metadata = { title: "Settings · Joey's Pet Studio" }

export default function SettingsPage() {
  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Settings" />
      <ComingSoon step={8}>Shop details, opening hours, prices, rooms, staff and WhatsApp.</ComingSoon>
    </div>
  )
}
