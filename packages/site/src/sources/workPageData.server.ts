/**
 * What a work's page is handed (ATLAS-678): the work, and what it proves in each year whose map is online — computed
 * at the build from the same reading of the export as every other page of sources (`pageData.server.ts`).
 */

import { onlineAddress } from '@europe-historical-atlas/core/data/contentFormat'

import { workPath, worksPath } from './sourcePaths'

import type { SourcesData } from './sourcesData.server'
import type { Work } from '@europe-historical-atlas/core/content/worksIndex'
import type { SourceKind, SourceLicence } from '@europe-historical-atlas/core/data/contentFormat'

/** What a work proves in one year whose map is online. */
export interface WorkYear {
  /** The year. */
  readonly year: number
  /** The year's bibliography, where the work is listed among the others. */
  readonly path: string
  /** How many of its sources the year names — an encyclopaedia's articles. */
  readonly named: number
  /** How many cities it proves that year. */
  readonly cities: number
  /** How many testimonies were read in it. */
  readonly proofs: number
  /** How many holders were taken from a district on its word. */
  readonly deductions: number
}

/** What a work's page shows. */
export interface WorkPageData {
  /** Its title — an encyclopaedia's site. */
  readonly title: string
  /** Its author, or `null`. */
  readonly author: string | null
  /** The year of the edition read, or `null`. */
  readonly editionYear: number | null
  /** Its kind, or `null` while the contribution has not filed it. */
  readonly kind: SourceKind | null
  /** Its licence, or `null` when none is filed — or when an encyclopaedia's articles do not share one. */
  readonly licence: SourceLicence | null
  /** Where it is read online — a web address alone, never a path of the disk (`onlineAddress`) — or `null`. */
  readonly url: string | null
  /** How many sources of the register it is made of: one, or every article of an encyclopaedia. */
  readonly sources: number
  /** The years it serves, ascending: those whose map is online and whose testimonies name it. */
  readonly years: readonly WorkYear[]
}

/** The works that serve a year online, each with those years — computed once for a reading of the export. */
const SERVED = new WeakMap<SourcesData, Map<string, { work: Work; years: WorkYear[] }>>()

/**
 * The works that serve at least one year whose map is online, by key.
 * @param data - the site's sources
 * @returns each such work with the years it serves, ascending
 */
function servedWorks(data: SourcesData): Map<string, { work: Work; years: WorkYear[] }> {
  const known = SERVED.get(data)
  if (known !== undefined) return known
  const served = new Map<string, { work: Work; years: WorkYear[] }>()
  for (const year of data.published) {
    const { works } = data.year(year)
    const counted = [...works.primary, ...works.scholarly, ...works.tertiary, ...works.unfiled]
    for (const { work, named, cities, proofs, deductions } of counted) {
      const entry = served.get(work.key) ?? { work, years: [] }
      entry.years.push({ year, path: worksPath(year), named, cities, proofs, deductions })
      served.set(work.key, entry)
    }
  }
  SERVED.set(data, served)
  return served
}

/**
 * Every work's page: one for each work that serves a year whose map is online.
 * @param data - the site's sources
 * @returns the paths
 */
export function workPaths(data: SourcesData): string[] {
  return [...servedWorks(data).values()].map(({ work }) => workPath(work.address))
}

/**
 * What a work's page shows.
 * @param data - the site's sources
 * @param address - the last part of the page's address
 * @returns its data, or `null` when the address names no work, or a work no year online names — it has no page
 */
export function workPageData(data: SourcesData, address: string): WorkPageData | null {
  const work = data.workAt(address)
  const served = work === null ? undefined : servedWorks(data).get(work.key)
  if (work === null || served === undefined) return null
  const { title, author, editionYear, kind, licence, url, sources } = work
  return {
    title,
    author,
    editionYear,
    kind,
    licence,
    url: onlineAddress(url),
    sources: sources.length,
    years: served.years,
  }
}
