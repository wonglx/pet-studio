// The 7 colour tags from CLAUDE.md section 3. Class names are written out in
// full so Tailwind can find them.
export const TAG_COLORS = ["pink", "peach", "yellow", "mint", "sky", "lavender", "grey"] as const
export type TagColor = (typeof TAG_COLORS)[number]

export const TAG_SOFT_BG: Record<TagColor, string> = {
  pink: "bg-tag-pink",
  peach: "bg-tag-peach",
  yellow: "bg-tag-yellow",
  mint: "bg-tag-mint",
  sky: "bg-tag-sky",
  lavender: "bg-tag-lavender",
  grey: "bg-tag-grey",
}

/** Same name -> same colour, every time. Grey is left out (used for checked-out stays). */
export function colorFromName(name: string): TagColor {
  const choices = TAG_COLORS.filter((c) => c !== "grey")
  let hash = 0
  for (const ch of name.trim().toLowerCase()) hash = (hash * 31 + ch.codePointAt(0)!) >>> 0
  return choices[hash % choices.length]
}
