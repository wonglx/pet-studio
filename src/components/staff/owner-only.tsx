"use client"

import { useStaff } from "@/components/staff/staff-provider"

/**
 * Shows its content only to the owner. (The database also refuses
 * settings changes from non-owners — that is the real protection.)
 */
export function OwnerOnly({ children }: { children: React.ReactNode }) {
  const { isOwner } = useStaff()
  if (isOwner) return children
  return (
    <section className="mt-12 rounded-xl border border-border bg-card p-6">
      <p className="text-[15px] font-semibold">Only the owner can open Settings.</p>
      <p className="mt-1 text-[14px] text-muted-foreground">Ask Joey to unlock the iPad with the owner PIN.</p>
    </section>
  )
}
