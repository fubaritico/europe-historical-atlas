import { AtlasText } from '../AtlasText'

import { LegendGlyph } from './internal/LegendGlyph'

import type { LegendEntry } from './legendGlyphs'

/** What a legend takes. */
export interface MapLegendProps {
  /** Its entries, in their order — two columns, filled row by row. */
  entries: readonly LegendEntry[]
}

/**
 * The legend of the map's signs (ATLAS-616, lot B's `dl.leg`, plate 16): a description list, each entry a term and its
 * line, a round dark mark with the sign's glyph before them. The words are the page's, handed in; the glyph is drawn
 * inside the term, hidden from a screen reader.
 * @param props - its entries
 * @param props.entries - its entries
 * @returns the legend
 */
export function MapLegend({ entries }: Readonly<MapLegendProps>) {
  // Render
  return (
    <dl className="atlas-legend">
      {entries.map((entry) => (
        <div key={entry.glyph + entry.term} className="atlas-legend__entry">
          <dt className="atlas-legend__term">
            <LegendGlyph name={entry.glyph} />
            <AtlasText variant="term">{entry.term}</AtlasText>
          </dt>
          <AtlasText variant="note" as="dd" className="atlas-legend__line">
            {entry.line}
          </AtlasText>
        </div>
      ))}
    </dl>
  )
}
