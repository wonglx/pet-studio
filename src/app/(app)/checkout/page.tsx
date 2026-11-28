import { Suspense } from "react"

import { CheckoutScreen } from "./checkout-screen"

export const metadata = { title: "Checkout · Joey's Pet Studio" }

// Behind the PIN: nothing is drawn until a staff member is unlocked (StaffProvider),
// so Next.js can't pre-check this screen for instant navigation. See docs: instant-navigation.
export const instant = false

export default function CheckoutPage() {
  // Suspense: the screen reads ?booking= or ?pet= from the address.
  return (
    <Suspense fallback={<p className="text-[14px] text-muted-foreground">Loading…</p>}>
      <CheckoutScreen />
    </Suspense>
  )
}
