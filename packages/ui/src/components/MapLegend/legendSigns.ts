import type { CityImportance } from '@europe-historical-atlas/core/data/cityImportance'
import type { EventIcon } from '@europe-historical-atlas/core/data/contentFormat'

/**
 * A sign the map plants, as a legend shows it — the map's own drawing, never a glyph of its own (the dev, 2026-12-03:
 * « base tout sur les icônes »):
 * - `event` — an event's flat icon, as the map shows it from afar (`core/data/eventIcons`), the pin included;
 * - `city` — a city's mark, by its order (`core/data/cityMarks`).
 */
export type LegendSign =
  | {
      /** An event's icon. */
      kind: 'event'
      /** Which icon. */
      icon: EventIcon
    }
  | {
      /** A city's mark. */
      kind: 'city'
      /** The city's order. */
      importance: CityImportance
    }

/** One entry of a legend: its sign, its term and its line — the words the page's, the drawing the map's. */
export interface LegendEntry {
  /** The sign drawn before the words. */
  sign: LegendSign
  /** Its term: « Une bataille ». */
  term: string
  /** Its line: « Deux armées en campagne, l'année de la carte. ». */
  line: string
}
