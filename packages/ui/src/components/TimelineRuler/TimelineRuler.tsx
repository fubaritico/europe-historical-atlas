import { fractionOfYear, timelineTicks } from '@europe-historical-atlas/core/time/timelineScale'

import { yearRank } from './utils/yearRank'

import type { TimelineSpan } from '@europe-historical-atlas/core/time/timelineScale'

/** What the ruler needs. */
export interface TimelineRulerProps {
  /** The years it spans. */
  span: TimelineSpan
  /** The years that have a map, marked on it by a lozenge. */
  mapYears: readonly number[]
}

/**
 * The frieze's ruler (ATLAS-759, the frieze's trial; lot B, plate 15, `.tick`, `.yr`): a graduation a decade, longer
 * and darker a century, the century's year written in italics above it; **a lozenge on the line where a year has its
 * map** (`files/plans/atlas/interface-scenarios.md`: « a mark on the frieze where a year has its map ») — the instant's
 * shape of the frieze (`.pt i`). Drawing only, hidden from a screen reader: the cursor says the year. **On a narrow
 * screen fewer years are written** — every second century, then every fifth (`data-every`, `ui/styles/interface.css`;
 * Copilot's review of PR #5: eleven years in 51 px on a phone), until the phone's own frieze (lot B, plate 25).
 * @param props - the span and the maps' years
 * @param props.span - the years it spans
 * @param props.mapYears - the years that have a map
 * @returns the ruler
 */
export function TimelineRuler({ span, mapYears }: Readonly<TimelineRulerProps>) {
  // Derived
  const ticks = timelineTicks(span)

  // Handlers
  const place = (year: number): string => `${String(fractionOfYear(span, year) * 100)}%`

  // Render
  return (
    <div className="atlas-timeline-ruler" aria-hidden="true">
      {ticks.map((tick) => (
        <span
          key={tick.year}
          className="atlas-timeline-ruler__tick"
          data-major={tick.major}
          style={{ left: place(tick.year) }}
        />
      ))}
      {ticks
        .filter((tick) => tick.major)
        .map((tick) => (
          <span
            key={tick.year}
            className="atlas-timeline-ruler__year"
            data-every={yearRank(tick.year)}
            style={{ left: place(tick.year) }}
          >
            {tick.year}
          </span>
        ))}
      {mapYears.map((year) => (
        <span
          key={year}
          className="atlas-timeline-ruler__map"
          data-year={year}
          style={{ left: place(year) }}
        />
      ))}
    </div>
  )
}
