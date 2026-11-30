import { cn } from "@/lib/utils"

type Tone = "danger" | "warn" | "neutral" | "accent" | "success"

const TONES: Record<Tone, string> = {
  danger: "bg-danger-soft text-danger", // allergies
  warn: "bg-warn-soft text-warn", // behaviour warnings
  neutral: "bg-tag-grey text-muted-foreground", // neutered, cancelled
  accent: "bg-accent text-accent-foreground", // VIP, confirmed
  success: "bg-tag-mint text-success-ink", // done
}

/** Small rounded label, e.g. "Allergy: chicken", "VIP", "Neutered". */
export function TagPill({
  tone = "neutral",
  children,
  className,
}: {
  tone?: Tone
  children: React.ReactNode
  className?: string
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[12px] leading-4 font-semibold",
        TONES[tone],
        className
      )}
    >
      {children}
    </span>
  )
}
