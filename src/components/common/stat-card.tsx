import { cn } from "@/lib/utils"

/** White stat card: coloured dot + label + big number (Home, Pet Hotel). */
export function StatCard({
  label,
  value,
  dotClass = "bg-primary",
  className,
}: {
  label: string
  value: React.ReactNode
  /** Tailwind background class for the dot, e.g. "bg-success" */
  dotClass?: string
  className?: string
}) {
  return (
    <div className={cn("flex flex-col gap-1.5 rounded-xl border border-border bg-card px-4 py-3.5", className)}>
      <span className="flex items-center gap-2 text-[13px] font-semibold text-muted-foreground">
        <span className={cn("size-2 rounded-full", dotClass)} />
        {label}
      </span>
      <span className="text-[28px] leading-8 font-bold tabular-nums">{value}</span>
    </div>
  )
}
