/**
 * The works of a year (CORE-677, ATLAS-617): from a year's city sheets and the register of sources, the year's
 * bibliography as its pages show it — the documents of the time, then the scholars' works, then the encyclopaedias,
 * each with the number of cities it proves that year; the works that carry most of the proofs marked as the head of a
 * **selective bibliography that says it is one**.
 *
 * **A work is what gets a page**: a source of the register, or — for an encyclopaedia — its whole site: Wikipedia is
 * one line, « 4 721 articles », whatever the language of each article.
 */

import { uniqueAddresses } from './addressOf'
import { compareNames } from './alphabetPages'

import type {
  ContentCity,
  RegisteredSource,
  SourceKind,
  SourceLicence,
} from '../data/contentFormat'

/** The share of the proofs the head of a year's bibliography carries. */
export const HEAD_SHARE = 0.8

/** The section of a bibliography a work is listed in. */
export type WorkSection =
  /** The documents of the time. */
  | 'primary'
  /** The scholars' works and the historians' atlases. */
  | 'scholarly'
  /** The encyclopaedias, the collaborative databases and the maps on their own (CMS-701), last. */
  | 'tertiary'
  /** A source the contribution has not filed under a kind yet — said as such, never guessed. */
  | 'unfiled'

/** A work: a source of the register, or an encyclopaedia's site with its articles. */
export interface Work {
  /** Its key: the source's id, or the encyclopaedia's site. */
  readonly key: string
  /** The last part of its page's address. */
  readonly address: string
  /** Its title — an encyclopaedia's site or publisher. */
  readonly title: string
  /** Its author, or `null`. */
  readonly author: string | null
  /** The year of the edition read, or `null`. */
  readonly editionYear: number | null
  /** Its kind, or `null` while the contribution has not filed it. */
  readonly kind: SourceKind | null
  /** Its licence, or `null` — for an encyclopaedia, `null` unless all its articles share one. */
  readonly licence: SourceLicence | null
  /** Where it is read online, or `null` — `null` for an encyclopaedia's site, whose articles each have theirs. */
  readonly url: string | null
  /** The ids of the sources it is made of: itself, or every article of the encyclopaedia. */
  readonly sources: readonly string[]
}

/** A work in a year: what it proves there. */
export interface YearWork {
  /** The work. */
  readonly work: Work
  /** How many of its sources the year's testimonies name — its articles, for an encyclopaedia. */
  readonly named: number
  /** How many cities it proves that year: those with a testimony read in it. */
  readonly cities: number
  /** How many testimonies were read in it. */
  readonly proofs: number
  /** How many holders were taken from a district on its word, never read. */
  readonly deductions: number
  /** Whether it is of the head of the bibliography: the works that carry {@link HEAD_SHARE} of the proofs. */
  readonly head: boolean
}

/** A year's bibliography, each section ranked by the cities its works prove. */
export type WorksIndex = Readonly<Record<WorkSection, readonly YearWork[]>>

/** Each kind's section. */
const SECTIONS: Record<SourceKind, WorkSection> = {
  primary: 'primary',
  scholarly: 'scholarly',
  'historian-atlas': 'scholarly',
  encyclopaedia: 'tertiary',
  'crowd-database': 'tertiary',
  // CMS-701: a map on its own, most often redrawn from an atlas
  map: 'tertiary',
}

/**
 * The site an article is read on: its address's host, without `www.`, every Wikipedia one site whatever its language.
 * @param url - the article's address
 * @returns the site, or `null` for an address that is not one
 */
function siteOf(url: string): string | null {
  if (!URL.canParse(url)) return null
  const host = new URL(url).hostname.replace(/^www\./, '')
  return host.endsWith('.wikipedia.org') ? 'wikipedia.org' : host
}

/**
 * The work a source belongs to: an encyclopaedia's article to its site — or its publisher when it has no address —,
 * any other source to itself.
 * @param source - the source
 * @returns the work's key and the name its title is
 */
function workOf(source: RegisteredSource): { key: string; title: string | null } {
  if (source.kind !== 'encyclopaedia') return { key: source.id, title: null }
  const site = source.url === null ? null : siteOf(source.url)
  if (site !== null) return { key: `site:${site}`, title: site }
  if (source.publisher !== null)
    return { key: `publisher:${source.publisher}`, title: source.publisher }
  return { key: source.id, title: null }
}

/**
 * The surname an author's works are addressed by: the first author of several; « Šišić, Ferdo » by what stands before
 * the comma, « Ferdo Šišić » by its last word.
 * @param author - the author, as the register writes it
 * @returns the surname — the author whole when no word can be read as one
 */
function surnameOf(author: string): string {
  const first = (author.split(/;|\(| et | and | & /)[0] ?? author).trim()
  const surname = first.includes(',') ? first.split(',')[0] : first.split(/\s+/).pop()
  return surname === undefined || surname.trim() === '' ? author : surname
}

/**
 * The name a work's address is made from: its author's surname and its year — `sisic-1925` —, its title when it has
 * no author, an encyclopaedia's site without its ending.
 * @param work - the work, before its address
 * @returns the name
 */
function addressName(work: Omit<Work, 'address'>): string {
  if (work.key.startsWith('site:')) return work.title.replace(/\.[a-z]+$/, '')
  const year = work.editionYear === null ? '' : ` ${String(work.editionYear)}`
  if (work.author === null) return `${work.title.split(/\s+/).slice(0, 6).join(' ')}${year}`
  return `${surnameOf(work.author)}${year}`
}

/**
 * The licence a work's sources share, or `null` when they do not all say one.
 * @param sources - the sources the work is made of
 * @returns the licence, or `null`
 */
function sharedLicence(sources: readonly RegisteredSource[]): SourceLicence | null {
  const licences = new Set(sources.map(({ licence }) => licence))
  const [only] = licences
  return licences.size === 1 && only !== undefined ? only : null
}

/**
 * Every work of the register, each with its address — computed over the whole register, so a work's page keeps its
 * address whatever the year that names it.
 * @param sources - every source of the register
 * @returns the works, and the work of each source by the source's id
 */
export function worksOf(sources: readonly RegisteredSource[]): {
  works: Work[]
  bySource: Map<string, Work>
} {
  const grouped = new Map<string, { title: string | null; sources: RegisteredSource[] }>()
  for (const source of sources) {
    const { key, title } = workOf(source)
    const group = grouped.get(key) ?? { title, sources: [] }
    group.sources.push(source)
    grouped.set(key, group)
  }
  const bare = [...grouped].map(([key, group]): Omit<Work, 'address'> => {
    const [first] = group.sources
    if (first === undefined) throw new Error(`[core] the work ${key} is made of no source`)
    const single = group.title === null
    return {
      key,
      title: group.title ?? first.title,
      author: single ? first.author : null,
      editionYear: single ? first.editionYear : null,
      kind: first.kind,
      licence: sharedLicence(group.sources),
      url: single ? first.url : null,
      sources: group.sources.map(({ id }) => id),
    }
  })
  const addresses = uniqueAddresses(
    bare.map((work) => ({ key: work.key, name: addressName(work) }))
  )
  const works = bare.map((work): Work => {
    const address = addresses.get(work.key)
    if (address === undefined) throw new Error(`[core] the work ${work.key} got no address`)
    return { ...work, address }
  })
  const bySource = new Map(
    works.flatMap((work) => work.sources.map((id): [string, Work] => [id, work]))
  )
  return { works, bySource }
}

/** What a work is found to prove while a year's testimonies are read. */
interface Tally {
  /** The work. */
  work: Work
  /** Its sources the year names. */
  named: Set<string>
  /** The cities with a testimony read in it. */
  cities: Set<string>
  /** The testimonies read in it. */
  proofs: number
  /** The holders taken from a district on its word. */
  deductions: number
}

/**
 * What each work proves in a year.
 * @param cities - the year's city sheets
 * @param bySource - the work of each source
 * @returns one tally a work the year names
 * @throws {Error} when a testimony names a source the register lacks
 */
function tallies(cities: readonly ContentCity[], bySource: ReadonlyMap<string, Work>): Tally[] {
  const found = new Map<string, Tally>()
  for (const city of cities) {
    for (const testimony of city.testimonies) {
      const work = bySource.get(testimony.source.id)
      if (work === undefined)
        throw new Error(
          `[core] city sheet ${city.id}: its testimony names the source ${testimony.source.id}, which the register of sources lacks`
        )
      const tally: Tally = found.get(work.key) ?? {
        work,
        named: new Set(),
        cities: new Set(),
        proofs: 0,
        deductions: 0,
      }
      found.set(work.key, tally)
      tally.named.add(testimony.source.id)
      if (testimony.subject === 'holder' && testimony.byDistrict === true) tally.deductions += 1
      else {
        tally.proofs += 1
        tally.cities.add(city.id)
      }
    }
  }
  return [...found.values()]
}

/**
 * Most cities proved first, then most proofs, then by title.
 * @param a - one work in the year
 * @param b - another
 * @returns negative, zero or positive, as `Array.prototype.sort` asks
 */
function byProof(a: Omit<YearWork, 'head'>, b: Omit<YearWork, 'head'>): number {
  return b.cities - a.cities || b.proofs - a.proofs || compareNames(a.work.title, b.work.title)
}

/**
 * The keys of the works of the head: in rank order, the works that carry {@link HEAD_SHARE} of the proofs read in the
 * documents of the time and the scholars' works — the encyclopaedias are no part of a selection of works.
 * @param ranked - the documents and the works, ranked
 * @returns the head's keys — none when nothing was read in them
 */
function headKeys(ranked: readonly Omit<YearWork, 'head'>[]): Set<string> {
  const total = ranked.reduce((sum, { proofs }) => sum + proofs, 0)
  const head = new Set<string>()
  let carried = 0
  for (const { work, proofs } of ranked) {
    if (carried >= total * HEAD_SHARE) break
    head.add(work.key)
    carried += proofs
  }
  return head
}

/**
 * The section a work is listed in.
 * @param counted - the work in the year
 * @param counted.work - the work
 * @returns its kind's section — `unfiled` for a work the contribution has not filed
 */
function sectionOf({ work }: { work: Work }): WorkSection {
  return work.kind === null ? 'unfiled' : SECTIONS[work.kind]
}

/**
 * A year's bibliography.
 * @param cities - the year's city sheets
 * @param bySource - the work of each source of the register ({@link worksOf})
 * @returns the works the year names, by section, each ranked by the cities it proves
 * @throws {Error} when a testimony names a source the register lacks
 */
export function worksIndex(
  cities: readonly ContentCity[],
  bySource: ReadonlyMap<string, Work>
): WorksIndex {
  const counted = tallies(cities, bySource)
    .map((tally) => ({
      work: tally.work,
      named: tally.named.size,
      cities: tally.cities.size,
      proofs: tally.proofs,
      deductions: tally.deductions,
    }))
    .sort(byProof)
  const selective = counted.filter((each) => ['primary', 'scholarly'].includes(sectionOf(each)))
  const head = headKeys(selective)
  const section = (name: WorkSection): YearWork[] =>
    counted
      .filter((each) => sectionOf(each) === name)
      .map((each) => ({ ...each, head: head.has(each.work.key) }))
  return {
    primary: section('primary'),
    scholarly: section('scholarly'),
    tertiary: section('tertiary'),
    unfiled: section('unfiled'),
  }
}
