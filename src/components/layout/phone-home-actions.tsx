"use client"

import { Lock, Settings } from "lucide-react"
import Link from "next/link"

import { useStaff } from "@/components/staff/staff-provider"
import { Button } from "@/components/ui/button"

/** Phone-only buttons in the Home header: Lock, and Settings for the owner. */
export function PhoneHomeActions() {
  const { isOwner, lock } = useStaff()
  return (
    <>
      <Button variant="outline" size="icon-round" className="bg-card md:hidden" onClick={lock} aria-label="Lock">
        <Lock className="size-5" strokeWidth={1.75} />
      </Button>
      {isOwner ? (
        <Button asChild variant="outline" size="icon-round" className="bg-card md:hidden">
          <Link href="/settings" aria-label="Settings">
            <Settings className="size-5" strokeWidth={1.75} />
          </Link>
        </Button>
      ) : null}
    </>
  )
}
