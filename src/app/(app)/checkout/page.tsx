import { ComingSoon } from "@/components/layout/coming-soon"
import { PageHeader } from "@/components/layout/page-header"

export const metadata = { title: "Checkout · Joey's Pet Studio" }

export default function CheckoutPage() {
  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Checkout" />
      <ComingSoon step={7}>Pick items, see the bill and record the payment.</ComingSoon>
    </div>
  )
}
