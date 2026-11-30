import Image from "next/image"

import { cn } from "@/lib/utils"

/**
 * Round shop logo. `public/logo.svg` is a placeholder (caramel paw print) —
 * replace that file with Joey's real logo and every screen updates.
 */
export function ShopLogo({ size = 84, className }: { size?: number; className?: string }) {
  return (
    <Image
      src="/logo.svg"
      alt="Joey's Pet Studio logo"
      width={size}
      height={size}
      priority
      className={cn("rounded-full border border-border bg-card", className)}
    />
  )
}
