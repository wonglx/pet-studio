import { ComingSoon } from "@/components/layout/coming-soon"
import { PageHeader } from "@/components/layout/page-header"

export const metadata = { title: "Customers · Joey's Pet Studio" }

export default function CustomersPage() {
  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Customers" />
      <ComingSoon step={4}>Customer list, pet profiles, care notes and visit history.</ComingSoon>
    </div>
  )
}
