import type { LegendGlyphName } from '../legendGlyphs'

/** Each glyph's lines, in a 24-unit box (lot B, plate 16, `dl.leg dt svg`). */
const DRAWINGS: Readonly<Record<LegendGlyphName, React.ReactElement>> = {
  swords: <path d="M4 4l16 16M20 4L4 20" />,
  cross: <path d="M12 3v18M7 8h10M5 21h14" />,
  rings: (
    <>
      <circle cx="12" cy="12" r="3" />
      <circle cx="12" cy="12" r="8" />
    </>
  ),
  house: <path d="M3 18h18M5 18V9l7-5 7 5v9M10 18v-5h4v5" />,
}

/** What a glyph takes. */
export interface LegendGlyphProps {
  /** The glyph. */
  name: LegendGlyphName
}

/**
 * A legend's glyph in its round dark mark, two rings inside it (lot B's `dl.leg dt`). **Decorative**: hidden from a
 * screen reader, the term beside it carrying the meaning.
 * @param props - the glyph
 * @param props.name - the glyph
 * @returns the mark
 */
export function LegendGlyph({ name }: Readonly<LegendGlyphProps>) {
  // Render
  return (
    <span className="atlas-legend__mark" aria-hidden="true" data-glyph={name}>
      <svg viewBox="0 0 24 24">{DRAWINGS[name]}</svg>
    </span>
  )
}
