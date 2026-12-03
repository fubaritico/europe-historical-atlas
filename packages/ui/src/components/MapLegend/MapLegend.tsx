import { AtlasText } from '../AtlasText'

import { LegendSign } from './internal/LegendSign'

import type { LegendEntry } from './legendSigns'

/** What a legend takes. */
export interface MapLegendProps {
  /** Its entries, in their order — two columns, filled row by row. */
  entries: readonly LegendEntry[]
}

/**
 * The legend of the map's signs (ATLAS-616, lot B's `dl.leg`, plate 16): a description list, each entry a term and its
 * line, the sign before them as the map draws it — an event's icon, a city's mark (the dev, 2026-12-03). The words are
 * the page's, handed in; the sign is drawn inside the term, hidden from a screen reader.
 * @param props - its entries
 * @param props.entries - its entries
 * @returns the legend
 */
export function MapLegend({ entries }: Readonly<MapLegendProps>) {
  // Render
  return (
    <dl className="atlas-legend">
      {entries.map((entry) => (
        <div key={entry.term} className="atlas-legend__entry">
          <dt className="atlas-legend__term">
            <LegendSign sign={entry.sign} />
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
