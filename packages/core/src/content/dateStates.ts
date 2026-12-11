/**
 * Where each date of the atlas stands, and what a source may be used for (CORE-677, ATLAS-617) — both **computed,
 * never typed**: a date is published because its map is online, under way because the base holds city sheets for it;
 * a source may be traced over because its licence allows it.
 */

import type { SourceLicence } from '../data/contentFormat'

/** Where a date stands. */
export type DateState =
  /** Its map is online: its pages of sources exist. */
  | 'published'
  /** The base holds city sheets for it and its map is not online: « 190 villes saisies, carte en préparation ». */
  | 'under-way'
  /** Nothing exists for it yet. */
  | 'to-come'

/** A date of the stack, as the page of the dates shows it. */
export interface StackDate {
  /** The year. */
  readonly year: number
  /** Where it stands. */
  readonly state: DateState
  /** How many city sheets the base holds for it. */
  readonly cities: number
}

/** What the stack of dates is computed from. */
export interface StackInput {
  /** The centuries the atlas is to show, whether anything exists for them or not. */
  readonly centuries: readonly number[]
  /** How many city sheets the base holds, by year — a year absent holds none. */
  readonly cities: ReadonlyMap<number, number>
  /** The years whose map is online. */
  readonly published: ReadonlySet<number>
}

/**
 * The stack of dates: every century, and every other year that has a map online or city sheets — an intermediate
 * date —, ascending.
 * @param input - the centuries, the sheets by year, the years online
 * @returns each date with its state and its number of city sheets
 */
export function stackOfDates(input: StackInput): StackDate[] {
  const { centuries, cities, published } = input
  const years = new Set([...centuries, ...published, ...cities.keys()])
  return [...years]
    .sort((a, b) => a - b)
    .map((year): StackDate => {
      const count = cities.get(year) ?? 0
      const state = published.has(year) ? 'published' : count > 0 ? 'under-way' : 'to-come'
      return { year, state, cities: count }
    })
}

/** What a source of a map's outlines was used as. */
export type TraceUse =
  /** Its licence allows a map to be traced over it. */
  | 'tracing'
  /** Its rights are reserved: it was read, never traced. */
  | 'reference'

/** Each licence's use. */
const USES: Record<SourceLicence, TraceUse> = {
  'public-domain': 'tracing',
  cc0: 'tracing',
  'cc-by': 'tracing',
  'cc-by-sa': 'tracing',
  // CMS-701: a map under NC or ND is read, never traced — the year would carry its restriction
  'cc-by-nc': 'reference',
  'cc-by-nc-sa': 'reference',
  'cc-by-nd': 'reference',
  'cc-by-nc-nd': 'reference',
  'all-rights-reserved': 'reference',
}

/**
 * What a source of a map's outlines may be used as, from its licence.
 * @param licence - the source's licence, `null` while the contribution has not filed it
 * @returns the use, or `null` for a licence not filed — said as such on the page, never guessed
 */
export function traceUse(licence: SourceLicence | null): TraceUse | null {
  return licence === null ? null : USES[licence]
}
