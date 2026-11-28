/** Temporary placeholder card for screens that are built in a later step. */
export function ComingSoon({ step, children }: { step: number; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border border-border bg-card p-6">
      <p className="section-label">Build step {step}</p>
      <p className="mt-2 text-[14px] text-muted-foreground">{children}</p>
    </section>
  )
}
