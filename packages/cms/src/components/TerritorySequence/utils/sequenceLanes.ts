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
  /** The axis's last year. */
  readonly to: number
  /** The bands, lane by lane. */
  readonly lanes: readonly (readonly SequenceBand[])[]
}

/** How many years the axis runs past the last year an element names, for an open band to read as open. */
const OPEN_TAIL = 25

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
  const to = Math.max(...named) + OPEN_TAIL
  const bands = [...elements]
    .sort((a, b) => a.start - b.start || a.id - b.id)
    .map((element): SequenceBand => {
      const last = lastYearInForce(element, elements)
      return { element, from: element.start, to: last ?? to, open: last === null }
    })
  const lanes: SequenceBand[][] = []
  for (const band of bands) {
    const lane = lanes.find((placed) => (placed.at(-1)?.to ?? Number.NEGATIVE_INFINITY) < band.from)
    if (lane === undefined) lanes.push([band])
    else lane.push(band)
  }
  return { from, to, lanes }
}
