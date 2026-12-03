/**
 * The glyphs a legend draws (lot B, plate 16), each standing for what the map plants:
 * - `swords` — crossed swords: a battle, a siege.
 * - `cross` — the cross: a council, a foundation, a coronation.
 * - `rings` — the double circle: a capital, a seat of power.
 * - `house` — the house: a city.
 */
export const LEGEND_GLYPHS = ['swords', 'cross', 'rings', 'house'] as const

/** A legend's glyph. */
export type LegendGlyphName = (typeof LEGEND_GLYPHS)[number]

/** One entry of a legend: its glyph, its term and its line — the words the page's, the glyph the legend's. */
export interface LegendEntry {
  /** The glyph drawn in its round mark. */
  glyph: LegendGlyphName
  /** Its term: « Épées croisées ». */
  term: string
  /** Its line: « Une bataille, un siège. ». */
  line: string
}
