import type { CenturyEntry } from './centuryEntry'

/** What the selector shows, read from the store and worked out once a render. */
export interface CenturyView {
  /** The list, one line per century of the range. */
  readonly entries: readonly CenturyEntry[]
  /** Whether a map is loading. */
  readonly busy: boolean
  /** The year on the map now, `null` before the first. */
  readonly shownYear: number | null
  /** The year the selector names: the one asked while it loads, else the one shown; `null` before the first. */
  readonly year: number | null
  /** That year's century, `null` before the first. */
  readonly century: number | null
  /** The nearest century before it with a map, `null` when none. */
  readonly previous: CenturyEntry | null
  /** The nearest century after it with a map, `null` when none. */
  readonly next: CenturyEntry | null
}
