import { Suspense } from "react"

import { CustomersScreen } from "./customers-screen"

export const metadata = { title: "Customers · Joey's Pet Studio" }

// Behind the PIN: nothing is drawn until a staff member is unlocked (StaffProvider),
// so Next.js can't pre-check this screen for instant navigation. See docs: instant-navigation.
export const instant = false

export default function CustomersPage() {
  // Suspense: the screen reads ?customer= and ?pet= from the address.
  return (
    <Suspense fallback={<p className="text-[14px] text-muted-foreground">Loading…</p>}>
      <CustomersScreen />
    </Suspense>
  )
}
