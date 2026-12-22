import {
  periodIndex,
  periodsInForce,
  territoryChain,
  territoryPaths,
} from '@europe-historical-atlas/core/data/territoryChain'

import { dependencyPeriodOf } from '../fields/dependencyPeriodOf'

import type { StoredPeriod } from '../fields/dependencyPeriodOf'
import type {
  DependencyPeriod,
  PeriodIndex,
} from '@europe-historical-atlas/core/data/territoryChain'
import type { PayloadRequest } from 'payload'

/**
 * The dependency periods of the base as `core` reads them (CMS-775) — what the lists of « Sous l'autorité de » and of a
 * period's suzerain are filtered by, and what the refusal of a loop reads. Read whole: a few thousand short records.
 */

/**
 * Every dependency period of the base out of the bin, read for the chain.
 * @param req - the request, so the read runs in its transaction
 * @param territory - one territory's periods only, when given — what a check of one territory needs (review ARCH-002)
 * @returns the periods, those that cannot be read left out (`dependencyPeriodOf`)
 */
export async function periodsOfBase(
  req: PayloadRequest,
  territory?: number
): Promise<DependencyPeriod[]> {
  const { docs } = await req.payload.find({
    collection: 'territory-periods',
    ...(territory === undefined ? {} : { where: { territory: { equals: territory } } }),
    depth: 0,
    pagination: false,
    req,
  })
  return (docs as StoredPeriod[])
    .map(dependencyPeriodOf)
    .filter((period): period is DependencyPeriod => period !== null)
}

/**
 * The territories a period is in force for in a year — the ones a list at that date may offer: a territory sovereign,
 * under a suzerain or « unknown » that year, never one in a gap or before its first period.
 * @param index - the periods, by territory
 * @param year - the year
 * @returns their numbers
 */
export function territoriesCoveredAt(index: PeriodIndex, year: number): number[] {
  return [...index.keys()].filter((territory) => periodsInForce(index, territory, year).length > 0)
}

/** A loop a period would close: the year it is first closed, and its territories, the period's own first and last. */
export interface PeriodLoop {
  /** The first year the loop holds. */
  readonly year: number
  /** Its territories, from the period's territory up and back to it. */
  readonly territories: readonly number[]
}

/**
 * The years a period's chain may change over its life: its start, and every year another period starts or ends after
 * an end, until the period's own end — its end entered, else the next start of its territory and nature.
 * @param periods - the periods of the base, without the one being saved
 * @param period - the period being saved
 * @returns the years, ascending
 */
function changeYears(periods: readonly DependencyPeriod[], period: DependencyPeriod): number[] {
  const start = period.start.year
  const next = periods
    .filter(
      (p) => p.territory === period.territory && p.nature === period.nature && p.start.year > start
    )
    .map((p) => p.start.year - 1)
  const last = Math.min(period.end?.year ?? Infinity, ...next)
  const years = new Set([start])
  for (const p of periods) {
    if (p.start.year > start && p.start.year <= last) years.add(p.start.year)
    if (p.end !== null && p.end.year + 1 > start && p.end.year + 1 <= last)
      years.add(p.end.year + 1)
  }
  return [...years].sort((a, b) => a - b)
}

/**
 * Whether a period would close a loop at any year of its life: its territory's chain, the period counted in, climbs
 * back to it (the royaume de France under the duché de Bretagne, itself under the royaume de France) — however the
 * periods were entered, the later one first or not.
 * @param periods - the periods of the base, without the one being saved
 * @param period - the period being saved
 * @returns the first loop it closes, or `null` when there is none
 */
export function loopThrough(
  periods: readonly DependencyPeriod[],
  period: DependencyPeriod
): PeriodLoop | null {
  if (period.answersTo === 'suzerain' && period.suzerain === period.territory)
    return { year: period.start.year, territories: [period.territory, period.territory] }
  const index = periodIndex([...periods, period])
  for (const year of changeYears(periods, period)) {
    const loop = territoryPaths(territoryChain(index, period.territory, year)).find(
      (path) => path.end === 'loop' && path.territories.at(-1) === period.territory
    )
    if (loop !== undefined) return { year, territories: loop.territories }
  }
  return null
}
