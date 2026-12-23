/**
 * The frieze of a territory's dated sequence « sous l'autorité de » (CMS-777; the dev, 2026-12-22): each element a band
 * on the time axis, from its start to its end — the end entered, never past the year before the next element of its
 * nature starts (`core/data/territoryChain`'s `lastYearInForce`), else open to the axis's end. Two elements whose bands overlap go on two lanes; a gap between two bands is an
 * interregnum, left empty. Pure: the block draws what this returns.
 */

import { lastYearInForce } from '@europe-historical-atlas/core/data/territoryChain'

/** An element of the sequence, as the block reads it. */
export interface SequenceElement {
  /** Its record. */
  readonly id: number
  /** What is above the territory: a suzerain, sovereign, unknown. */
  readonly answersTo: 'suzerain' | 'sovereign' | 'unknown'
  /** The suzerain's name, when there is one. */
  readonly suzerainName: string | null
  /** Its nature. */
  readonly nature: 'effective' | 'homage'
  /** The year it starts. */
  readonly start: number
  /** The year it ends, when entered. */
  readonly end: number | null
  /** Whether a map proposed it (CARTO-794): it then never cuts short one a source gives. */
  readonly proposed?: boolean
}

/** A band of the frieze. */
export interface SequenceBand {
  /** The element. */
  readonly element: SequenceElement
  /** The first year the band covers. */
  readonly from: number
  /** The last year it covers. */
  readonly to: number
  /** Open: no end entered and no element after it — it runs to the axis's end. */
  readonly open: boolean
}

/** The frieze: its axis and its lanes, the first lane on top. */
export interface SequenceFrieze {
  /** The axis's first year. */
  readonly from: number
  /** The axis's end: the last year named, or past it when a band is open — then no year of history, never written. */
  readonly to: number
  /** The bands, lane by lane. */
  readonly lanes: readonly (readonly SequenceBand[])[]
}

/** The least the axis runs past the last year an element names, in years, for an open band to read as open. */
const OPEN_TAIL = 25

/** The part of the years named the axis runs past them, so « sans fin connue » has its place under an open band. */
const OPEN_TAIL_SHARE = 0.25

/** How close to the one before a year may be written on the axis, as a part of its width: closer, they would overlap. */
const TICK_GAP = 0.06

/** Past this part of the axis, a year is written against the frieze's right edge, so it stays inside: one at most. */
export const LATE = 0.92

/**
 * Where a year stands on the axis.
 * @param frieze - the axis
 * @param year - the year
 * @returns its place, from 0 at the axis's first year to 1 at its end
 */
export function placeOnAxis(frieze: Pick<SequenceFrieze, 'from' | 'to'>, year: number): number {
  return (year - frieze.from) / (frieze.to - frieze.from + 1)
}

/**
 * The years written on the axis: those the bands start at, and the ends entered — **never a year the frieze made up to
 * leave an open band room** (the dev, 2026-12-23: a territory of 1400 read « 1400 … 1425 »). One too close to the year
 * before is left to the list under the frieze.
 * @param frieze - the frieze
 * @returns the years, ascending
 */
export function axisYears(frieze: SequenceFrieze): number[] {
  const bands = frieze.lanes.flat()
  const starts = new Set(bands.map((band) => band.from))
  // An end followed at once by a start says the same limit twice: the start alone is written
  const ends = bands.filter((band) => !band.open && !starts.has(band.to + 1)).map((band) => band.to)
  const written: number[] = []
  for (const year of [...new Set([...starts, ...ends])].sort((a, b) => a - b)) {
    const before = written.at(-1)
    if (before === undefined || placeOnAxis(frieze, year) - placeOnAxis(frieze, before) >= TICK_GAP)
      written.push(year)
  }
  const beforeLast = written.at(-2)
  if (beforeLast !== undefined && placeOnAxis(frieze, beforeLast) > LATE) written.splice(-2, 1)
  return written
}

/**
 * The frieze of a territory's elements.
 * @param elements - the territory's elements, in any order
 * @returns the axis and the lanes; no lane for no element
 */
export function sequenceLanes(elements: readonly SequenceElement[]): SequenceFrieze {
  if (elements.length === 0) return { from: 0, to: 0, lanes: [] }
  const named = elements.flatMap((element) =>
    element.end === null ? [element.start] : [element.start, element.end]
  )
  const from = Math.min(...named)
  const last = Math.max(...named)
  const open = elements.some((element) => lastYearInForce(element, elements) === null)
  const to = open ? last + Math.max(OPEN_TAIL, Math.ceil((last - from) * OPEN_TAIL_SHARE)) : last
  const bands = [...elements]
    .sort((a, b) => a.start - b.start || a.id - b.id)
    .map((element): SequenceBand => {
      const end = lastYearInForce(element, elements)
      return { element, from: element.start, to: end ?? to, open: end === null }
    })
  const lanes: SequenceBand[][] = []
  for (const band of bands) {
    const lane = lanes.find((placed) => (placed.at(-1)?.to ?? Number.NEGATIVE_INFINITY) < band.from)
    if (lane === undefined) lanes.push([band])
    else lane.push(band)
  }
  return { from, to, lanes }
}
