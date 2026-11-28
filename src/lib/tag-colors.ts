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

/** Strong colour as a background (dots). */
export const TAG_STRONG_BG: Record<TagColor, string> = {
  pink: "bg-tag-pink-strong",
  peach: "bg-tag-peach-strong",
  yellow: "bg-tag-yellow-strong",
  mint: "bg-tag-mint-strong",
  sky: "bg-tag-sky-strong",
  lavender: "bg-tag-lavender-strong",
  grey: "bg-tag-grey-strong",
}

/** Strong colour as the 6px left border of booking cards. */
export const TAG_STRONG_BORDER: Record<TagColor, string> = {
  pink: "border-l-tag-pink-strong",
  peach: "border-l-tag-peach-strong",
  yellow: "border-l-tag-yellow-strong",
  mint: "border-l-tag-mint-strong",
  sky: "border-l-tag-sky-strong",
  lavender: "border-l-tag-lavender-strong",
  grey: "border-l-tag-grey-strong",
}

export const TAG_LABEL: Record<TagColor, string> = {
  pink: "Pink",
  peach: "Peach",
  yellow: "Yellow",
  mint: "Mint",
  sky: "Sky",
  lavender: "Lavender",
  grey: "Grey",
}
