import { ANSWERS_TO } from '@europe-historical-atlas/core/data/contentFormat'
import { LINK_NATURES } from '@europe-historical-atlas/core/data/linkNature'
import { isDateRefusal } from '@europe-historical-atlas/core/time/historicalDate'

import { authorityElementOf, colourOf } from '../fields/authorityElementOf'
import { describeDateRefusalFr, toHistoricalDate } from '../fields/historicalDate'
import { relationId } from '../fields/relationId'

import { present } from './docRecords'
import { territoryNumberOf } from './toContentTerritory'

import type { DocId } from './docRecords'
import type { ChainRegister } from './toContentChain'
import type { StoredElement } from '../fields/authorityElementOf'
import type {
  AnswersTo,
  ContentAuthorityElement,
  ContentLinkLine,
  ContentPerson,
} from '@europe-historical-atlas/core/data/contentFormat'
import type { LinkNature } from '@europe-historical-atlas/core/data/linkNature'
import type { HistoricalDate } from '@europe-historical-atlas/core/time/historicalDate'

/** One source line of an element, as Payload answers it: its source bare or resolved. */
export interface DocElementLine {
  /** The source that says the element. */
  source?: { id: DocId } | DocId | null
  /** Where it says it. */
  where?: string | null
  /** Its own words. */
  quotation?: string | null
  /** The name as it writes the person or the land. */
  asWritten?: string | null
}

/** A « sous l'autorité de » element as the export reads it: the stored element, with its source lines. */
export interface DocElement extends StoredElement {
  /** What the sources say, one line a source. */
  readonly lines?: readonly DocElementLine[] | null
}

/**
 * Whether a value is one of a list.
 * @param list - the list
 * @param value - the stored value
 * @returns `true` for one of the list
 */
function isOneOf<T extends string>(list: readonly T[], value: unknown): value is T {
  return (list as readonly unknown[]).includes(value)
}

/**
 * One source line of an element.
 * @param line - the line, as stored
 * @param sources - the ids of the sources the export read
 * @param where - which element, for the error
 * @returns the line, naming its source by id
 * @throws {Error} when the line has no source, or names one the export did not read
 */
function toLine(
  line: DocElementLine,
  sources: ReadonlySet<string>,
  where: string
): ContentLinkLine {
  const id = relationId(line.source)
  if (id === null) throw new Error(`[CMS] ${where}: a source line names no source`)
  if (!sources.has(String(id))) {
    throw new Error(
      `[CMS] ${where}: a source line names source ${String(id)}, which the export did not read`
    )
  }
  return {
    source: String(id),
    where: present(line.where),
    quotation: present(line.quotation),
    asWritten: present(line.asWritten),
  }
}

/**
 * The persons of an element, as the export names them.
 * @param element - the element, as stored
 * @param register - the persons the export read
 * @param where - which element, for the error
 * @returns its persons, named
 * @throws {Error} when it names a person the export did not read
 */
function personsOf(element: DocElement, register: ChainRegister, where: string): ContentPerson[] {
  return (element.persons ?? []).map(({ person }) => {
    const id = relationId(person)
    const read = id === null ? undefined : register.persons.get(String(id))
    if (read === undefined)
      throw new Error(
        `[CMS] ${where}: it names person ${String(id)}, which the export did not read`
      )
    return read
  })
}

/**
 * What lies above an element's territory.
 * @param element - the element, as stored
 * @param where - which element, for the error
 * @returns what it answers to, and the suzerain's number — `null` unless it answers to a suzerain
 * @throws {Error} when what lies above is none the format knows, or a suzerain answer names no suzerain
 */
function aboveOf(
  element: DocElement,
  where: string
): { answersTo: AnswersTo; suzerain: number | null } {
  const { answersTo } = element
  if (!isOneOf<AnswersTo>(ANSWERS_TO, answersTo))
    throw new Error(
      `[CMS] ${where}: what lies above, "${String(answersTo)}", is none the format knows`
    )
  if (answersTo !== 'suzerain') return { answersTo, suzerain: null }
  const id = relationId(element.suzerain)
  if (id === null) throw new Error(`[CMS] ${where}: it answers to a suzerain it does not name`)
  return { answersTo, suzerain: territoryNumberOf(id, `${where}, suzerain`) }
}

/**
 * An element's dated stretch, read.
 * @param element - the element, as stored
 * @param where - which element, for the error
 * @returns its date
 * @throws {Error} when it has none, or one that cannot be read
 */
function dateOf(element: DocElement, where: string): HistoricalDate {
  if (element.date === undefined || element.date === null)
    throw new Error(`[CMS] ${where}: no date`)
  const date = toHistoricalDate(element.date)
  if (isDateRefusal(date)) throw new Error(`[CMS] ${where}: ${describeDateRefusalFr(date)}`)
  return date
}

/**
 * One element, as the pages of sources read it.
 * @param element - the element, as stored
 * @param register - the territories and the persons the export read
 * @param sources - the ids of the sources the export read
 * @returns the element, its territories by number
 * @throws {Error} when the element cannot say whose it is, what lies above, when or how — see {@link toContentElements}
 */
function toElement(
  element: DocElement,
  register: ChainRegister,
  sources: ReadonlySet<string>
): ContentAuthorityElement {
  const where = `element ${String(element.id)}`
  const territoryId = relationId(element.territory)
  if (territoryId === null) throw new Error(`[CMS] ${where}: no territory`)
  const territory = territoryNumberOf(territoryId, `${where}, territory`)
  const { answersTo, suzerain } = aboveOf(element, where)
  for (const named of [territory, suzerain])
    if (named !== null && !register.territories.has(named))
      throw new Error(
        `[CMS] ${where}: it names territory ${String(named)}, which the export did not read`
      )
  if (!isOneOf<LinkNature>(LINK_NATURES, element.nature))
    throw new Error(
      `[CMS] ${where}: its nature "${String(element.nature)}" is none the format knows`
    )
  const date = dateOf(element, where)
  // The chains read the element through `authorityElementOf`, which leaves out what it cannot read: refused here too,
  // so no element written to the file is one every chain ignores (review ARCH-002)
  if (authorityElementOf(element) === null)
    throw new Error(`[CMS] ${where}: the chain of territories cannot read it`)
  return {
    id: String(element.id),
    territory,
    answersTo,
    suzerain,
    nature: element.nature,
    date,
    persons: personsOf(element, register, where),
    ...colourOf(element.colour),
    lines: (element.lines ?? []).map((line) => toLine(line, sources, where)),
  }
}

/**
 * Every « sous l'autorité de » element of the base with the sources that say it (CMS-779) — what a page of sources
 * shows under a step of a city's chain. The homages the map does not follow are written too, their nature said; the
 * elements are written as the base holds them, their ends as entered.
 *
 * **An element that cannot be written whole stops the export and names itself** — its territory or its suzerain gone,
 * a territory, a person or a source the export did not read, a date or a nature that cannot be read. A page of sources
 * has no other reading: an element written with a hole would pass for an element read.
 * @param elements - every element, its source lines with it
 * @param register - the territories and the persons the export read
 * @param sources - the ids of the sources the export read
 * @returns the elements
 * @throws {Error} when an element cannot be written whole
 */
export function toContentElements(
  elements: readonly DocElement[],
  register: ChainRegister,
  sources: ReadonlySet<string>
): ContentAuthorityElement[] {
  return elements.map((element) => toElement(element, register, sources))
}
