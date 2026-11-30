import { PawPrint } from "lucide-react"

import { cn } from "@/lib/utils"

/** Quiet "nothing here" line with a small paw print (cream theme touch). */
export function EmptyNote({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <p className={cn("flex items-center gap-2 text-[14px] text-muted-foreground", className)}>
      <PawPrint className="size-4 shrink-0 text-line-strong" strokeWidth={1.75} aria-hidden />
      {children}
    </p>
  )
}
