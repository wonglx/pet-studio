import { Cat, Dog } from "lucide-react"

import type { AvatarIcon } from "@/lib/pets"
import { TAG_SOFT_BG, type TagColor } from "@/lib/tag-colors"
import { cn } from "@/lib/utils"

type PetAvatarProps = {
  name: string
  icon: AvatarIcon
  color: TagColor
  /** 38–44 in lists, 72 on the pet profile (CLAUDE.md 3b) */
  size?: number
  className?: string
}

/** Round pet avatar: outline dog / cat face, or the first letter, on a soft tag colour. */
export function PetAvatar({ name, icon, color, size = 44, className }: PetAvatarProps) {
  const Icon = icon === "dog" ? Dog : icon === "cat" ? Cat : null
  return (
    <span
      aria-hidden
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full font-bold text-foreground",
        TAG_SOFT_BG[color] ?? TAG_SOFT_BG.grey,
        className
      )}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.42) }}
    >
      {Icon ? (
        <Icon strokeWidth={1.6} style={{ width: size * 0.55, height: size * 0.55 }} />
      ) : (
        (Array.from(name.trim())[0]?.toUpperCase() ?? "?")
      )}
    </span>
  )
}
