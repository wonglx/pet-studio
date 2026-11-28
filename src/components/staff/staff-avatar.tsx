import { TAG_SOFT_BG, colorFromName } from "@/lib/tag-colors"
import { cn } from "@/lib/utils"

/** Round avatar with the staff member's first letter on a soft tag colour. */
export function StaffAvatar({ name, size = 44, className }: { name: string; size?: number; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full font-bold text-foreground",
        TAG_SOFT_BG[colorFromName(name)],
        className
      )}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.4) }}
    >
      {Array.from(name.trim())[0]?.toUpperCase() ?? "?"}
    </span>
  )
}
