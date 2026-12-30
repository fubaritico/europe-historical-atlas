/**
 * The chain of territories at a year — never entered, computed from the **“under the authority of” elements** (CORE-774, epic CMS-772;
 * the dev, 2026-12-22). A city at a year is *under the authority of* a territory; each territory carries its elements,
 * one per suzerain (never one per person; a second under the same suzerain only where its colour changes, CMS-832): the duchy of Brittany, sovereign, then under the kingdom of France, is two
 * elements whatever the number of its dukes. From the city's territory, the elements in force in the year are followed,
 * territory after territory, up to one that answers to no one — Nantes → duchy of Brittany → kingdom of France.
 *
 * **When an element is in force**, by nature (an effective subjection, a homage alone, `linkNature`), **by years** — a
 * city's sheet is a year and a map is a year, so months and days of a start or an end do not narrow it, as in
 * `time/dateOverlap`:
 * - it starts in its start's year;
 * - **without an end entered, it lasts until the start of the next element of the same nature** — it never runs on into
 *   the next one, even when an end was entered past that start;
 * - **an end entered before the next start leaves a gap** — an interregnum (England, 1649–1660): in the gap nothing is
 *   in force, and the chain ends « unknown » until an element is entered there;
 * - **two elements of the same nature and the same start are two readings**, kept both — a divided history, hatched.
 *
 * **Which nature the chain follows** (the rules of 2026-12-21, REPO-765): the effective elements in force; a homage only
 * when no effective element is — in a gap of the effective elements too. **« Unknown » yields to any reading**: beside a
 * suzerain or a sovereign read the same start, it is dropped (the dev, 2026-12-22: a reading replaces the unknown).
 * Persons are a bonus: carried, never read here.
 *
 * **A proposal never replaces a reading** (CARTO-793; the dev, 2026-12-23): an element drawn from a map, not yet checked
 * by the historian, is followed only where no element read is in force, of either nature, and never cuts one short.
 *
 * Pure: the CMS shows it under a city's « Sous l'autorité de », the export writes it, the Cartographer checks a city by it.
 */

import { FOLLOWED_NATURE } from './linkNature'

import type { ChainEnd } from './chainEnd'
import type { LinkNature } from './linkNature'
import type { HistoricalMoment } from '../time/historicalDate'

/** A person an element names as holding the territory — a bonus: it reinforces a reading, never builds a chain. */
export interface AuthorityElementPerson {
  /** The person's record. */
  readonly person: number
  /** Since when the source has the person holding it, when it says; `null` otherwise. */
  readonly from: HistoricalMoment | null
}

/** What every “under the authority of” element carries, whatever lies above it. */
interface AuthorityElementBase {
  /** The element's record. */
  readonly id: number
  /** The territory the element is of — the vassal, when there is a suzerain. */
  readonly territory: number
  /** The bond: an effective subjection, or a homage alone. */
  readonly nature: LinkNature
  /** When it starts. */
  readonly start: HistoricalMoment
  /** When it ends, when a source says; `null` — it lasts until the next element of its nature starts. */
  readonly end: HistoricalMoment | null
  /** The persons holding the territory over the element, as a bonus. */
  readonly persons: readonly AuthorityElementPerson[]
  /** Proposed by a map, to be checked by the historian (CARTO-793); absent or `false` — an element read. */
  readonly proposed?: boolean
  /** The colour the territory wears over the element, where it is not its own (CMS-832); absent when it is. */
  readonly colour?: string
}

/**
 * An “under the authority of” element of a territory: what lies above it over a stretch of its life — a suzerain territory, no one (it
 * is sovereign) or we do not know.
 */
export type AuthorityElement =
  | (AuthorityElementBase & {
      /** Under a suzerain. */
      readonly answersTo: 'suzerain'
      /** The suzerain territory. */
      readonly suzerain: number
    })
  | (AuthorityElementBase & {
      /** Sovereign — a reading says no one is above it — or unknown — no reading says. */
      readonly answersTo: 'sovereign' | 'unknown'
    })

/** The elements of a base, by territory — built once, read by every chain. */
export type AuthorityElementIndex = ReadonlyMap<number, readonly AuthorityElement[]>

/**
 * Index the elements by the territory they are of.
 * @param elements - every element of the base, whatever its dates
 * @returns them by territory, in the order given
 */
export function authorityElementIndex(
  elements: readonly AuthorityElement[]
): AuthorityElementIndex {
  const index = new Map<number, AuthorityElement[]>()
  for (const element of elements) {
    const own = index.get(element.territory)
    if (own === undefined) index.set(element.territory, [element])
    else own.push(element)
  }
  return index
}

/** An element by its years, as the rule of its end reads it — the chain's elements and the CMS's frieze alike. */
export interface ElementYears {
  /** The bond, effective or homage. */
  readonly nature: LinkNature
  /** Its start year. */
  readonly start: number
  /** Its end year entered, or `null`. */
  readonly end: number | null
  /** Proposed by a map, to be checked; absent or `false` — an element read. */
  readonly proposed?: boolean
}

/**
 * The last year an element is in force — the rule of `inForceOfNature`, said by its years: its end entered, but never
 * past the year before the next element of its nature starts. A proposal never bounds an element read.
 * @param element - the element
 * @param sameTerritory - the other elements of its territory, it among them or not
 * @returns the last year, or `null` when it is open: no end entered and no element of its nature after it
 */
export function lastYearInForce(
  element: ElementYears,
  sameTerritory: readonly ElementYears[]
): number | null {
  const bound = Math.min(
    ...sameTerritory
      .filter(
        (other) =>
          other.nature === element.nature &&
          other.start > element.start &&
          (other.proposed !== true || element.proposed === true)
      )
      .map((other) => other.start - 1)
  )
  if (element.end !== null)
    return Number.isFinite(bound) ? Math.min(element.end, bound) : element.end
  return Number.isFinite(bound) ? bound : null
}

/**
 * The elements of one nature in force in a year: those of the latest start not after the year, unless their end entered
 * is before it.
 * @param elements - the territory's elements
 * @param nature - the nature
 * @param year - the year
 * @returns the elements in force — two or more when the readings divide, none in a gap or before the first
 */
function inForceOfNature(
  elements: readonly AuthorityElement[],
  nature: LinkNature,
  year: number
): AuthorityElement[] {
  const started = elements.filter((e) => e.nature === nature && e.start.year <= year)
  if (started.length === 0) return []
  const latest = Math.max(...started.map((e) => e.start.year))
  return started.filter((e) => e.start.year === latest && (e.end === null || year <= e.end.year))
}

/**
 * The elements in force in a year among some of a territory's: the effective ones, else the homages.
 * @param elements - the elements, all read or all proposed
 * @param year - the year
 * @returns the elements in force
 */
function inForceAmong(elements: readonly AuthorityElement[], year: number): AuthorityElement[] {
  const followed = inForceOfNature(elements, FOLLOWED_NATURE, year)
  return followed.length > 0 ? followed : inForceOfNature(elements, 'homage', year)
}

/**
 * The elements a territory's chain follows in a year: its effective elements in force, else its homages in force — those
 * read first, those a map proposes only when none read is in force.
 * @param index - the elements, by territory
 * @param territory - the territory
 * @param year - the year, a historical year
 * @returns the elements in force followed — empty when nothing is in force that year
 */
export function elementsInForce(
  index: AuthorityElementIndex,
  territory: number,
  year: number
): AuthorityElement[] {
  // A territory with no element at all has nothing in force: its chain ends « unknown », as in a gap
  const own = index.get(territory) ?? []
  const read = inForceAmong(
    own.filter((element) => element.proposed !== true),
    year
  )
  if (read.length > 0) return read
  return inForceAmong(
    own.filter((element) => element.proposed === true),
    year
  )
}

/**
 * The colour a territory wears in a year (CMS-832, the dev, 2026-12-29: it keeps its own by default, and wears another
 * over a period, when it is a vassal and not in its own): the one of the element in force, else its own.
 * @param inForce - its elements in force that year ({@link elementsInForce}); where the readings divide, the first that
 *   gives a colour answers
 * @param own - its own colour, `null` when it has none
 * @returns the colour, as a map holds one — a hex string, or « no colour » —, or `null`
 */
export function colourInForce(
  inForce: readonly Pick<AuthorityElement, 'colour'>[],
  own: string | null
): string | null {
  return inForce.find(({ colour }) => colour !== undefined)?.colour ?? own
}

/** One territory of the chain, and what lies above it. */
export interface TerritoryChainNode {
  /** The territory. */
  readonly territory: number
  /** The element it was reached by, from the territory below; `null` for the one the chain starts from. */
  readonly via: number | null
  /** The territories above it in the year, one per element in force — two or more when the readings divide. */
  readonly above: readonly TerritoryChainNode[]
  /** Why the branch ends here, when `above` is empty — or `sovereign` when one reading says so beside the others. */
  readonly end: ChainEnd | null
}

/**
 * The chain of a territory at a year: every element in force followed, branch by branch, from the fief up.
 *
 * An element saying sovereign ends its branch as sovereign; an element saying unknown, or no element in force, ends it as
 * unknown — *beyond, we do not know*, never a silent gap; a territory met twice in a branch ends it as a loop.
 * @param index - the elements, by territory (`authorityElementIndex`)
 * @param territory - the territory the chain starts from — a city's « sous l'autorité de »
 * @param year - the year
 * @returns the chain, its root that territory
 */
export function territoryChain(
  index: AuthorityElementIndex,
  territory: number,
  year: number
): TerritoryChainNode {
  return climb(index, territory, null, year, new Set())
}

/**
 * One territory and its branches above, the territories met on the way up kept for the loop.
 * @param index - the elements, by territory
 * @param territory - the territory
 * @param via - the element it was reached by
 * @param year - the year
 * @param below - the territories of this branch under it
 * @returns its node
 */
function climb(
  index: AuthorityElementIndex,
  territory: number,
  via: number | null,
  year: number,
  below: ReadonlySet<number>
): TerritoryChainNode {
  if (below.has(territory)) return { territory, via, above: [], end: 'loop' }
  const inForce = elementsInForce(index, territory, year)
  const met = new Set([...below, territory])
  const above: TerritoryChainNode[] = []
  for (const element of inForce) {
    if (element.answersTo === 'suzerain')
      above.push(climb(index, element.suzerain, element.id, year, met))
  }
  const sovereign = inForce.some((e) => e.answersTo === 'sovereign')
  if (above.length > 0) return { territory, via, above, end: sovereign ? 'sovereign' : null }
  return { territory, via, above, end: sovereign ? 'sovereign' : 'unknown' }
}

/** One path of a chain of territories: its territories from the start up, and how it ends. */
export interface TerritoryPath {
  /** The territories, the one the chain starts from first. */
  readonly territories: readonly number[]
  /**
   * The element each territory was reached by, from the one below — one per territory, `null` for the first: what a
   * step of a city's chain is proved by (CMS-779). Of two readings entered twice, the path keeps the first met.
   */
  readonly via: readonly (number | null)[]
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
    return [{ territories: [chain.territory], via: [chain.via], end: chain.end }]
  }
  const paths = chain.above.flatMap((node) =>
    allPaths(node).map((path) => ({
      territories: [chain.territory, ...path.territories],
      via: [chain.via, ...path.via],
      end: path.end,
    }))
  )
  // A territory read as sovereign by one reading and under a suzerain by another: its sovereign reading is a path too
  return chain.end === 'sovereign'
    ? [{ territories: [chain.territory], via: [chain.via], end: 'sovereign' }, ...paths]
    : paths
}
