import { ComingSoon } from "@/components/layout/coming-soon"
import { PageHeader } from "@/components/layout/page-header"

export const metadata = { title: "Checkout · Joey's Pet Studio" }

// Behind the PIN: nothing is drawn until a staff member is unlocked (StaffProvider),
// so Next.js can't pre-check this screen for instant navigation. See docs: instant-navigation.
export const instant = false

export default function CheckoutPage() {
  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Checkout" />
      <ComingSoon step={7}>Pick items, see the bill and record the payment.</ComingSoon>
    </div>
  )
}
