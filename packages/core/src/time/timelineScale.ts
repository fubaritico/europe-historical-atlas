/**
 * The scale of the synchronoptic frieze's ruler (ATLAS-759, the frieze's trial; ATLAS-358 for the whole frieze): which
 * years it spans, where a year stands on it, which year a point of it is, and its graduations. Pure, so the ruler, the
 * cursor and their tests read one arithmetic.
 *
 * **The span covers the maps' centuries whole** (the dev, 2026-12-18: « toute l'étendue des cartes publiées », a
 * graduation a decade, a year written a century): from the hundred at or before the first map to the hundred after the
 * last — 500 to 1500 for the maps 500, 1100 … 1400.
 */

/** The years a ruler spans, `start` before `end`. */
export interface TimelineSpan {
  /** Its first year, a whole hundred. */
  readonly start: number
  /** Its last year, a whole hundred after the last map. */
  readonly end: number
}

/** A graduation of the ruler. */
export interface TimelineTick {
  /** Its year. */
  readonly year: number
  /** Whether it is a century's, written under the ruler's line; a decade's otherwise. */
  readonly major: boolean
}

/** The years between two graduations. */
export const TIMELINE_TICK_YEARS = 10

/** The years between two written graduations. */
export const TIMELINE_MAJOR_YEARS = 100

/**
 * The span of a ruler over the maps.
 * @param mapYears - the years that have a map, in any order
 * @returns from the hundred at or before the first to the hundred after the last; `null` when there is no map
 */
export function timelineSpanOf(mapYears: readonly number[]): TimelineSpan | null {
  if (mapYears.length === 0) return null
  const first = Math.min(...mapYears)
  const last = Math.max(...mapYears)
  return {
    start: Math.floor(first / TIMELINE_MAJOR_YEARS) * TIMELINE_MAJOR_YEARS,
    end: Math.floor(last / TIMELINE_MAJOR_YEARS) * TIMELINE_MAJOR_YEARS + TIMELINE_MAJOR_YEARS,
  }
}

/**
 * Where a year stands on the ruler.
 * @param span - the ruler's span
 * @param year - the year
 * @returns its place from the start (`0`) to the end (`1`), held inside them
 */
export function fractionOfYear(span: TimelineSpan, year: number): number {
  return Math.min(1, Math.max(0, (year - span.start) / (span.end - span.start)))
}

/**
 * The year a point of the ruler is.
 * @param span - the ruler's span
 * @param fraction - the point, from the start (`0`) to the end (`1`); held inside them
 * @returns the whole year there
 */
export function yearAtFraction(span: TimelineSpan, fraction: number): number {
  const held = Math.min(1, Math.max(0, fraction))
  return Math.round(span.start + held * (span.end - span.start))
}

/**
 * The ruler's graduations, a decade apart, the centuries' marked.
 * @param span - the ruler's span
 * @returns every graduation from its start to its end, both included
 */
export function timelineTicks(span: TimelineSpan): TimelineTick[] {
  const ticks: TimelineTick[] = []
  for (let year = span.start; year <= span.end; year += TIMELINE_TICK_YEARS) {
    ticks.push({ year, major: year % TIMELINE_MAJOR_YEARS === 0 })
  }
  return ticks
}
