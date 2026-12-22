/**
 * The chain of territories at a year — never entered, computed from the **dependency periods** (CORE-774, epic CMS-772;
 * the dev, 2026-12-22). A city at a year is *under the authority of* a territory; each territory carries its periods,
 * one per suzerain (never one per person): the duchy of Brittany, sovereign, then under the kingdom of France, is two
 * periods whatever the number of its dukes. From the city's territory, the periods in force in the year are followed,
 * territory after territory, up to one that answers to no one — Nantes → duchy of Brittany → kingdom of France.
 *
 * **When a period is in force**, by nature (an effective subjection, a homage alone, `linkNature`), **by years** — a
 * city's sheet is a year and a map is a year, so months and days of a start or an end do not narrow it, as in
 * `time/dateOverlap`:
 * - it starts in its start's year;
 * - **without an end entered, it lasts until the start of the next period of the same nature** — it never runs on into
 *   the next one, even when an end was entered past that start;
 * - **an end entered before the next start leaves a gap** — an interregnum (England, 1649–1660): in the gap nothing is
 *   in force, and the chain ends « unknown » until a period is entered there;
 * - **two periods of the same nature and the same start are two readings**, kept both — a divided history, hatched.
 *
 * **Which nature the chain follows** (the rules of 2026-12-21, REPO-765): the effective periods in force; a homage only
 * when no effective period is — in a gap of the effective periods too. **« Unknown » yields to any reading**: beside a
 * suzerain or a sovereign read the same start, it is dropped (the dev, 2026-12-22: a reading replaces the unknown).
 * Persons are a bonus: carried, never read here.
 *
 * Pure: the CMS shows it under a city's « Sous l'autorité de », the export writes it, the Cartographer checks a city by it.
 */

import { FOLLOWED_NATURE } from './linkNature'

import type { ChainEnd } from './hierarchyChain'
import type { LinkNature } from './linkNature'
import type { HistoricalMoment } from '../time/historicalDate'

/** A person a period names as holding the territory — a bonus: it reinforces a reading, never builds a chain. */
export interface PeriodPerson {
  /** The person's record. */
  readonly person: number
  /** Since when the source has the person holding it, when it says; `null` otherwise. */
  readonly from: HistoricalMoment | null
}

/** What every dependency period carries, whatever lies above it. */
interface PeriodBase {
  /** The period's record. */
  readonly id: number
  /** The territory the period is of — the vassal, when there is a suzerain. */
  readonly territory: number
  /** The bond: an effective subjection, or a homage alone. */
  readonly nature: LinkNature
  /** When it starts. */
  readonly start: HistoricalMoment
  /** When it ends, when a source says; `null` — it lasts until the next period of its nature starts. */
  readonly end: HistoricalMoment | null
  /** The persons holding the territory over the period, as a bonus. */
  readonly persons: readonly PeriodPerson[]
}

/**
 * A dependency period of a territory: what lies above it over a stretch of its life — a suzerain territory, no one (it
 * is sovereign) or we do not know.
 */
export type DependencyPeriod =
  | (PeriodBase & {
      /** Under a suzerain. */
      readonly answersTo: 'suzerain'
      /** The suzerain territory. */
      readonly suzerain: number
    })
  | (PeriodBase & {
      /** Sovereign — a reading says no one is above it — or unknown — no reading says. */
      readonly answersTo: 'sovereign' | 'unknown'
    })

/** The periods of a base, by territory — built once, read by every chain. */
export type PeriodIndex = ReadonlyMap<number, readonly DependencyPeriod[]>

/**
 * Index the periods by the territory they are of.
 * @param periods - every period of the base, whatever its dates
 * @returns them by territory, in the order given
 */
export function periodIndex(periods: readonly DependencyPeriod[]): PeriodIndex {
  const index = new Map<number, DependencyPeriod[]>()
  for (const period of periods) {
    const own = index.get(period.territory)
    if (own === undefined) index.set(period.territory, [period])
    else own.push(period)
  }
  return index
}

/**
 * The periods of one nature in force in a year: those of the latest start not after the year, unless their end entered
 * is before it.
 * @param periods - the territory's periods
 * @param nature - the nature
 * @param year - the year
 * @returns the periods in force — two or more when the readings divide, none in a gap or before the first
 */
function inForceOfNature(
  periods: readonly DependencyPeriod[],
  nature: LinkNature,
  year: number
): DependencyPeriod[] {
  const started = periods.filter((p) => p.nature === nature && p.start.year <= year)
  if (started.length === 0) return []
  const latest = Math.max(...started.map((p) => p.start.year))
  return started.filter((p) => p.start.year === latest && (p.end === null || year <= p.end.year))
}

/**
 * The periods a territory's chain follows in a year: its effective periods in force, else its homages in force.
 * @param index - the periods, by territory
 * @param territory - the territory
 * @param year - the year, a historical year
 * @returns the periods in force followed — empty when nothing is in force that year
 */
export function periodsInForce(
  index: PeriodIndex,
  territory: number,
  year: number
): DependencyPeriod[] {
  // A territory with no period at all has nothing in force: its chain ends « unknown », as in a gap
  const own = index.get(territory) ?? []
  const followed = inForceOfNature(own, FOLLOWED_NATURE, year)
  return followed.length > 0 ? followed : inForceOfNature(own, 'homage', year)
}

/** One territory of the chain, and what lies above it. */
export interface TerritoryChainNode {
  /** The territory. */
  readonly territory: number
  /** The period it was reached by, from the territory below; `null` for the one the chain starts from. */
  readonly via: number | null
  /** The territories above it in the year, one per period in force — two or more when the readings divide. */
  readonly above: readonly TerritoryChainNode[]
  /** Why the branch ends here, when `above` is empty — or `sovereign` when one reading says so beside the others. */
  readonly end: ChainEnd | null
}

/**
 * The chain of a territory at a year: every period in force followed, branch by branch, from the fief up.
 *
 * A period saying sovereign ends its branch as sovereign; a period saying unknown, or no period in force, ends it as
 * unknown — *beyond, we do not know*, never a silent gap; a territory met twice in a branch ends it as a loop.
 * @param index - the periods, by territory (`periodIndex`)
 * @param territory - the territory the chain starts from — a city's « sous l'autorité de »
 * @param year - the year
 * @returns the chain, its root that territory
 */
export function territoryChain(
  index: PeriodIndex,
  territory: number,
  year: number
): TerritoryChainNode {
  return climb(index, territory, null, year, new Set())
}

/**
 * One territory and its branches above, the territories met on the way up kept for the loop.
 * @param index - the periods, by territory
 * @param territory - the territory
 * @param via - the period it was reached by
 * @param year - the year
 * @param below - the territories of this branch under it
 * @returns its node
 */
function climb(
  index: PeriodIndex,
  territory: number,
  via: number | null,
  year: number,
  below: ReadonlySet<number>
): TerritoryChainNode {
  if (below.has(territory)) return { territory, via, above: [], end: 'loop' }
  const inForce = periodsInForce(index, territory, year)
  const met = new Set([...below, territory])
  const above: TerritoryChainNode[] = []
  for (const period of inForce) {
    if (period.answersTo === 'suzerain')
      above.push(climb(index, period.suzerain, period.id, year, met))
  }
  const sovereign = inForce.some((p) => p.answersTo === 'sovereign')
  if (above.length > 0) return { territory, via, above, end: sovereign ? 'sovereign' : null }
  return { territory, via, above, end: sovereign ? 'sovereign' : 'unknown' }
}

/** One path of a chain of territories: its territories from the start up, and how it ends. */
export interface TerritoryPath {
  /** The territories, the one the chain starts from first. */
  readonly territories: readonly number[]
  /** How it ends. */
  readonly end: ChainEnd
}

/**
 * Every path of a chain, each once — one when the readings agree, one per branch when they divide. What a screen
 * lists: « duchy of Brittany → kingdom of France — sovereign ».
 * @param chain - the chain
 * @returns each distinct path, in the order first met
 */
export function territoryPaths(chain: TerritoryChainNode): TerritoryPath[] {
  const seen = new Set<string>()
  return allPaths(chain).filter((path) => {
    const key = `${path.territories.join('>')}|${path.end}`
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

/**
 * Every path of a chain, a reading entered twice giving its path twice.
 * @param chain - the chain
 * @returns each path
 */
function allPaths(chain: TerritoryChainNode): TerritoryPath[] {
  if (chain.above.length === 0) {
    // `territoryChain` ends every branch with its reason; a node without one is not a chain it built
    if (chain.end === null)
      throw new Error(
        `[core] a chain's branch ends at territory ${String(chain.territory)} with no reason`
      )
    return [{ territories: [chain.territory], end: chain.end }]
  }
  const paths = chain.above.flatMap((node) =>
    allPaths(node).map((path) => ({
      territories: [chain.territory, ...path.territories],
      end: path.end,
    }))
  )
  // A territory read as sovereign by one reading and under a suzerain by another: its sovereign reading is a path too
  return chain.end === 'sovereign'
    ? [{ territories: [chain.territory], end: 'sovereign' }, ...paths]
    : paths
}
