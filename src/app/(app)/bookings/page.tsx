import { Suspense } from "react"

import { BookingsScreen } from "./bookings-screen"

export const metadata = { title: "Bookings · Joey's Pet Studio" }

// Behind the PIN: nothing is drawn until a staff member is unlocked (StaffProvider),
// so Next.js can't pre-check this screen for instant navigation. See docs: instant-navigation.
export const instant = false

export default function BookingsPage() {
  // Suspense: the screen reads ?new=1&pet=... from the address.
  return (
    <Suspense fallback={<p className="text-[14px] text-muted-foreground">Loading…</p>}>
      <BookingsScreen />
    </Suspense>
  )
}
