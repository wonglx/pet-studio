import { cn } from "@/lib/utils"

/** Stat card: coloured dot + label + big number on white or a pastel fill (Home, Pet Hotel). */
export function StatCard({
  label,
  value,
  dotClass = "bg-primary",
  fillClass,
  className,
}: {
  label: string
  value: React.ReactNode
  /** Tailwind background class for the dot, e.g. "bg-success" */
  dotClass?: string
  /** Soft card fill, e.g. "bg-tag-mint" (Home / Pet Hotel stat cards). Default: plain card. */
  fillClass?: string
  className?: string
}) {
  return (
    <div
      className={cn(
        "flex flex-col gap-1.5 rounded-xl border px-4 py-3.5",
        fillClass ? cn(fillClass, "border-transparent") : "border-border bg-card",
        className
      )}
    >
      <span className={cn("flex items-center gap-2 text-[13px] font-semibold", fillClass ? "text-foreground" : "text-muted-foreground")}>
        <span className={cn("size-2 rounded-full", dotClass)} />
        {label}
      </span>
      <span className="text-[28px] leading-8 font-bold tabular-nums">{value}</span>
    </div>
  )
}
