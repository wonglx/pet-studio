import { Suspense } from "react"

import { OwnerOnly } from "@/components/staff/owner-only"

import { SettingsScreen } from "./settings-screen"

export const metadata = { title: "Settings · Joey's Pet Studio" }

// Behind the PIN: nothing is drawn until a staff member is unlocked (StaffProvider),
// so Next.js can't pre-check this screen for instant navigation. See docs: instant-navigation.
export const instant = false

export default function SettingsPage() {
  // Only the owner can open Settings (the database checks this too).
  return (
    <OwnerOnly>
      <Suspense fallback={<p className="text-[14px] text-muted-foreground">Loading…</p>}>
        <SettingsScreen />
      </Suspense>
    </OwnerOnly>
  )
}
