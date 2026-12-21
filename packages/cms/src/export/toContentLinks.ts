import { LINK_NATURES } from '@europe-historical-atlas/core/data/linkNature'
import { isDateRefusal } from '@europe-historical-atlas/core/time/historicalDate'

import { describeDateRefusalFr, toHistoricalDate } from '../fields/historicalDate'
import { relationId } from '../fields/relationId'
import { isSovereignLink } from '../fields/sovereignLinkOf'

import { present } from './docRecords'

import type { DocId } from './docRecords'
import type { ChainRegister } from './toContentChain'
import type { StoredLink } from '../fields/hierarchyLinkOf'
import type {
  ContentHierarchy,
  ContentLink,
  ContentLinkLine,
} from '@europe-historical-atlas/core/data/contentFormat'
import type { LinkNature } from '@europe-historical-atlas/core/data/linkNature'

/** One source line of a link, as Payload answers it: its source bare or resolved. */
export interface DocLinkLine {
  /** The source that says the link. */
  source?: { id: DocId } | DocId | null
  /** Where it says it. */
  where?: string | null
  /** Its own words. */
  quotation?: string | null
  /** The name as it writes the person or the land. */
  asWritten?: string | null
}

/** A hierarchical link as the export reads it: the stored link, with its source lines. */
export interface DocLink extends StoredLink {
  /** What the sources say, one line a source. */
  readonly lines?: readonly DocLinkLine[] | null
}

/**
 * Whether a value is a link's nature.
 * @param value - the stored nature
 * @returns `true` for one of the list
 */
function isNature(value: unknown): value is LinkNature {
  return (LINK_NATURES as readonly unknown[]).includes(value)
}

/**
 * One source line of a link.
 * @param line - the line, as stored
 * @param sources - the ids of the sources the export read
 * @param where - which link, for the error
 * @returns the line, naming its source by id
 * @throws {Error} when the line has no source, or names one the export did not read
 */
function toLine(line: DocLinkLine, sources: ReadonlySet<string>, where: string): ContentLinkLine {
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
 * The two titles of a link, each one the export read.
 * @param link - the link, as stored
 * @param register - the titles the export read
 * @param where - which link, for the error
 * @returns the vassal's id and the suzerain's — `null` for a link that says « no one »
 * @throws {Error} when the vassal or the suzerain is gone, or is a title the export did not read
 */
function titlesOf(
  link: DocLink,
  register: ChainRegister,
  where: string
): { vassal: string; suzerain: string | null } {
  const vassal = relationId(link.vassal)
  if (vassal === null) throw new Error(`[CMS] ${where}: no vassal`)
  const suzerain = link.answersTo === 'no-one' ? null : relationId(link.suzerain)
  if (suzerain === null && link.answersTo !== 'no-one') {
    throw new Error(`[CMS] ${where}: no suzerain, and it does not say « no one »`)
  }
  for (const title of [vassal, suzerain]) {
    if (title !== null && !register.titles.has(String(title))) {
      throw new Error(
        `[CMS] ${where}: it names title ${String(title)}, which the export did not read`
      )
    }
  }
  return { vassal: String(vassal), suzerain: suzerain === null ? null : String(suzerain) }
}

/**
 * One link, as the pages of sources read it.
 * @param link - the link, as stored
 * @param register - the titles the export read
 * @param sources - the ids of the sources the export read
 * @returns the link, its titles named by id
 * @throws {Error} when the link cannot say who answers to whom, when, or how — see {@link toContentHierarchy}
 */
function toLink(link: DocLink, register: ChainRegister, sources: ReadonlySet<string>): ContentLink {
  const where = `hierarchy link ${String(link.id)}`
  const titles = titlesOf(link, register, where)
  if (!isNature(link.nature)) {
    throw new Error(`[CMS] ${where}: its nature "${String(link.nature)}" is none the format knows`)
  }
  if (link.date === undefined || link.date === null) throw new Error(`[CMS] ${where}: no date`)
  const date = toHistoricalDate(link.date)
  if (isDateRefusal(date)) throw new Error(`[CMS] ${where}: ${describeDateRefusalFr(date)}`)
  return {
    id: String(link.id),
    ...titles,
    nature: link.nature,
    date,
    lines: (link.lines ?? []).map((line) => toLine(line, sources, where)),
  }
}

/**
 * Every hierarchical link of the base with the sources that say it, and the titles the links name (CMS-676) — what a
 * page of sources shows under a step of a city's chain. The homages the map does not follow are written too, their
 * nature said.
 *
 * **A link that cannot be written whole stops the export and names itself** — its vassal or its suzerain gone, a title
 * or a source the export did not read, a date or a nature that cannot be read. The chains leave such a link out and
 * say « we do not know » above its title (`hierarchyLinkOf`); a page of sources has no such reading: a link written
 * with a hole would pass for a link read.
 * @param register - the titles the export read
 * @param links - every link, its source lines with it
 * @param sources - the ids of the sources the export read
 * @returns the links and the titles they name, a title ticked « souverain » with its dates (REPO-765)
 * @throws {Error} when a link cannot be written whole
 */
export function toContentHierarchy(
  register: ChainRegister,
  links: readonly DocLink[],
  sources: ReadonlySet<string>
): ContentHierarchy {
  const written = links.map((link) => toLink(link, register, sources))
  const named = new Set(
    written.flatMap(({ vassal, suzerain }) => (suzerain === null ? [vassal] : [vassal, suzerain]))
  )
  // A title ticked « souverain » carries its dates (REPO-765): the Cartographer's import sets it at the top over them,
  // whatever a homage says. The register holds them as the links that end a chain at it (sovereignLinkOf).
  const sovereignty = new Map(
    register.links.filter(isSovereignLink).map(({ vassal, date }) => [vassal, date])
  )
  const titles = [...register.titles.values()]
    .filter(({ id }) => named.has(id) || sovereignty.has(id))
    .map((title) => {
      const sovereign = sovereignty.get(title.id)
      return sovereign === undefined ? title : { ...title, sovereign }
    })
  return { titles, links: written }
}
