"use client"

import { Plus } from "lucide-react"
import Link from "next/link"

import { Button } from "@/components/ui/button"

/**
 * "New Booking" (iPad) / round "+" (phone).
 * Without onClick it opens the New Booking window on the Bookings page;
 * with onClick the screen opens its own New Booking window (e.g. Pet Hotel).
 */
export function NewBookingButton({ onClick }: { onClick?: () => void }) {
  if (onClick) {
    return (
      <>
        <Button className="hidden md:inline-flex" onClick={onClick}>
          <Plus className="size-5" strokeWidth={2} />
          New Booking
        </Button>
        <Button size="icon-round" className="md:hidden" onClick={onClick} aria-label="New Booking">
          <Plus className="size-6" strokeWidth={2} />
        </Button>
      </>
    )
  }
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
