"use client"

import { Plus } from "lucide-react"
import Link from "next/link"

import { Button } from "@/components/ui/button"

/** "New Booking" (iPad) / round "+" (phone). Opens the New Booking window on the Bookings page. */
export function NewBookingButton() {
  return (
    <>
      <Button asChild className="hidden md:inline-flex">
        <Link href="/bookings?new=1">
          <Plus className="size-5" strokeWidth={2} />
          New Booking
        </Link>
      </Button>
      <Button asChild size="icon-round" className="md:hidden">
        <Link href="/bookings?new=1" aria-label="New Booking">
          <Plus className="size-6" strokeWidth={2} />
        </Link>
      </Button>
    </>
  )
}
