import {
  authorityElementIndex,
  territoryChain,
  territoryPaths,
} from '@europe-historical-atlas/core/data/territoryChain'

import { authorityElementOf } from '../fields/authorityElementOf'
import { relationId } from '../fields/relationId'

import { present } from './docRecords'
import { territoryNumberOf } from './toContentTerritory'

import type { DocId } from './docRecords'
import type { StoredElement } from '../fields/authorityElementOf'
import type {
  ContentChainReading,
  ContentChainStep,
  ContentHolder,
  ContentPerson,
} from '@europe-historical-atlas/core/data/contentFormat'
import type {
  AuthorityElement,
  AuthorityElementIndex,
} from '@europe-historical-atlas/core/data/territoryChain'

/** A territory as the export reads it: its number, its name, its Wikidata id and its kind. */
export interface DocTerritory {
  /** Its id. */
  id: DocId
  /** Its name, French: what a city under it is said to be under. */
  name?: string | null
  /** Its Wikidata id, or nothing for one that has none. */
  wikidata?: string | null
  /** Its kind, as the register stores it — the rank a chain's coherence is checked by (CARTO-491). */
  kind?: string | null
}

/** A person as the export reads it — the bonus of a sheet or an element. */
export interface DocPerson {
  /** Its id. */
  id: DocId
  /** Its French name. */
  name?: string | null
  /** Its Wikidata id, or nothing. */
  wikidata?: string | null
}

/** A step of a chain before the element it is reached by is known. */
type NamedTerritory = Omit<ContentChainStep, 'via'>

/** What every city's chain is computed from: the territories, named, the elements and the persons — read once. */
export interface ChainRegister {
  /** Each territory as a chain's step shows it, by its number. */
  readonly territories: ReadonlyMap<number, NamedTerritory>
  /** Every element the base holds, as `core`'s chain reads them, by territory. */
  readonly index: AuthorityElementIndex
  /** Each person, by its id as text. */
  readonly persons: ReadonlyMap<string, ContentPerson>
}

/**
 * The register the chains are computed from (CMS-779). A territory or a person without a name stops the export and
 * names it — a chain written with a hole would read as a chain. **An element `core` cannot read** (its territory gone,
 * its start unreadable, `authorityElementOf`) **is left out of the chains**, which then end « unknown » above its
 * territory: `elements.json` (`toContentElements`) refuses it loudly, so the export still stops on it.
 * @param territories - every territory
 * @param elements - every « sous l'autorité de » element
 * @param persons - every person
 * @returns the register
 * @throws {Error} when a territory or a person has no name
 */
export function chainRegister(
  territories: readonly DocTerritory[],
  elements: readonly StoredElement[],
  persons: readonly DocPerson[]
): ChainRegister {
  const named = new Map<number, NamedTerritory>()
  for (const territory of territories) {
    const where = `territory ${String(territory.id)}`
    if (typeof territory.name !== 'string' || territory.name === '')
      throw new Error(`[CMS] ${where}: no name`)
    const number = territoryNumberOf(territory.id, where)
    named.set(number, {
      territory: number,
      name: territory.name,
      wikidata: territory.wikidata ?? null,
      // The register requires a kind; a territory read without one is written without, and its step is not checked.
      ...(typeof territory.kind === 'string' && territory.kind !== ''
        ? { kind: territory.kind }
        : {}),
    })
  }
  const people = new Map<string, ContentPerson>()
  for (const person of persons) {
    if (typeof person.name !== 'string' || person.name === '')
      throw new Error(`[CMS] person ${String(person.id)}: no name`)
    people.set(String(person.id), { name: person.name, wikidata: present(person.wikidata) })
  }
  return {
    territories: named,
    index: authorityElementIndex(
      elements
        .map(authorityElementOf)
        .filter((element): element is AuthorityElement => element !== null)
    ),
    persons: people,
  }
}

/**
 * A territory of the register.
 * @param register - the territories
 * @param territory - its number
 * @param where - who names it, for the error
 * @returns it, named
 * @throws {Error} when the register lacks it
 */
function territoryOf(register: ChainRegister, territory: number, where: string): NamedTerritory {
  const named = register.territories.get(territory)
  if (named === undefined)
    throw new Error(
      `[CMS] ${where}: it names territory ${String(territory)}, which the export did not read`
    )
  return named
}

/**
 * The holder of a city whose sheet names the territory it is under the authority of: that territory — what a map's
 * territory is compared by.
 * @param register - the territories
 * @param territory - the sheet's « Sous l'autorité de », bare or resolved
 * @param where - which sheet, for the error
 * @returns the holder, or `null` when the sheet names no territory
 * @throws {Error} when the sheet names a territory the register lacks
 */
export function territoryHolder(
  register: ChainRegister,
  territory: unknown,
  where: string
): ContentHolder | null {
  const id = relationId(territory)
  if (id === null) return null
  const number = territoryNumberOf(id, where)
  const { name, wikidata } = territoryOf(register, number, where)
  return { name, wikidata, territory: number }
}

/**
 * The person a sheet names as holding the city, as a bonus.
 * @param register - the persons
 * @param person - the sheet's « Tenue par (personne) », bare or resolved
 * @param where - which sheet, for the error
 * @returns the person, or `null` when the sheet names none
 * @throws {Error} when the sheet names a person the export did not read
 */
export function sheetPerson(
  register: ChainRegister,
  person: unknown,
  where: string
): ContentPerson | null {
  const id = relationId(person)
  if (id === null) return null
  const read = register.persons.get(String(id))
  if (read === undefined)
    throw new Error(`[CMS] ${where}: it names person ${String(id)}, which the export did not read`)
  return read
}

/**
 * A city's chain at its sheet's year — every reading kept, each once (`territoryPaths`) — or `null` when its sheet
 * names no territory.
 * @param register - the territories and the elements
 * @param territory - the sheet's « Sous l'autorité de », bare or resolved
 * @param year - the sheet's first year
 * @param where - the sheet, for the error
 * @returns the readings, or `null`
 * @throws {Error} when the chain names a territory the register lacks
 */
export function contentChain(
  register: ChainRegister,
  territory: unknown,
  year: number,
  where: string
): ContentChainReading[] | null {
  const id = relationId(territory)
  if (id === null) return null
  return territoryPaths(territoryChain(register.index, territoryNumberOf(id, where), year)).map(
    (path) => ({
      territories: path.territories.map((step, at) => {
        const via = path.via[at] ?? null
        return { ...territoryOf(register, step, where), via: via === null ? null : String(via) }
      }),
      end: path.end,
    })
  )
}
