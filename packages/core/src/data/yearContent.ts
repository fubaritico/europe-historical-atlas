/**
 * The contribution's export, a file a year (CMS-676).
 *
 * One file held every city sheet of every map — 59.6 MB for four maps, where GitHub refuses a file past 100 MB — and
 * wrote each source into every testimony that names it. The export is now cut in five kinds of file:
 *
 * - `register.json` — the years that have a file, and the territories of the register;
 * - `sources.json` — every source of the base, **written once**, with what its own page says of it: its publisher,
 *   its kind, its licence, the sources it repeats;
 * - `years/<year>.json` — the city sheets dated to that year alone, a testimony naming its source by its id;
 * - `spans.json` — the sheets whose date covers several years, which belong to no one year's file;
 * - `elements.json` — every « sous l'autorité de » element with the sources that say it: what a page of sources shows
 *   under a step of a city's chain. An element holds over years, so it belongs to no one year's file.
 *
 * **The cut loses nothing**: a year read back ({@link joinYear}, with {@link joinSpans} for the sheets over several
 * years) gives the sheets the single file held for it, checked by the same schema ({@link sheetsOfYear}). So a reader
 * of a year works on {@link ContentCity}, as before.
 *
 * **Two versions on purpose while the single file lives**: `atlas.json` and `cartographer.json` keep
 * `CONTENT_FORMAT_VERSION`, these files carry {@link YEAR_CONTENT_VERSION} — one constant would make the atlas refuse
 * its committed file until the next export.
 */

import { z } from 'zod/mini'

import { dateCoversYear, yearSpanOf } from '../time/dateOverlap'

import { assetError } from './assetError'
import {
  authorityElementListSchema,
  cityListSchema,
  registeredSourceSchema,
  territoryListSchema,
} from './contentFormat'
import { checkPayload } from './yearSource'

import type {
  ContentAuthorityElement,
  ContentCity,
  ContentFile,
  ContentSource,
  ContentTerritory,
  ContentTestimony,
  RegisteredSource,
} from './contentFormat'

/**
 * The version of the files a year is read from. Bumped whenever one of their shapes changes — 12 since the sources
 * carry their kind and their licence, 13 since the links are written with their sources (`links.json`) and a chain's
 * title carries its id, 14 since a city's chain is of territories and the links are « sous l'autorité de » elements
 * (`elements.json`, CMS-779).
 */
export const YEAR_CONTENT_VERSION = 14

/** `register.json`: what every year shares, but the sources. */
export interface ContentRegister {
  /** The format's version. */
  version: number
  /**
   * The years that have a file, ascending. A year absent from it has no sheet dated to it alone — a fact, not a
   * failure; the sheets over several years are in `spans.json`, whatever the year.
   */
  years: number[]
  /** The territories of the register — what a city's holder and a map's territory are tied to. */
  territories: ContentTerritory[]
}

/** `sources.json`: every source of the base, once — those no sheet names too, a source repeated being one of them. */
export interface ContentSources {
  /** The format's version. */
  version: number
  /** The sources, by ascending id. */
  sources: RegisteredSource[]
}

/** A testimony as a year's file holds it: its source named by its id in `sources.json`. */
export type YearTestimony = ContentTestimony extends infer Testimony
  ? Testimony extends ContentTestimony
    ? Omit<Testimony, 'source'> & { source: string }
    : never
  : never

/** A city sheet as a year's file holds it. */
export type YearCity = Omit<ContentCity, 'testimonies'> & {
  /** What the sources say, each naming its source by id. */
  testimonies: YearTestimony[]
}

/** `years/<year>.json`: the city sheets dated to that year alone. */
export interface YearContent {
  /** The format's version. */
  version: number
  /** The year. */
  year: number
  /** Its city sheets, in the export's order. */
  cities: YearCity[]
}

/** `spans.json`: the city sheets whose date covers several years — none today, every sheet being of one date. */
export interface SpanContent {
  /** The format's version. */
  version: number
  /** The sheets, in the export's order. */
  cities: YearCity[]
}

/** `elements.json`: the « sous l'autorité de » elements with their sources. */
export interface ContentElements {
  /** The format's version. */
  version: number
  /** The elements, by ascending id. */
  elements: ContentAuthorityElement[]
}

/** An export cut into its files. */
export interface SplitContent {
  /** `register.json`. */
  register: ContentRegister
  /** `sources.json`. */
  sources: ContentSources
  /** One per year, ascending. */
  years: YearContent[]
  /** `spans.json`. */
  spans: SpanContent
  /** `elements.json`. */
  elements: ContentElements
}

/** {@link ContentRegister}. */
const registerSchema: z.ZodMiniType<ContentRegister> = z.strictObject({
  version: z.literal(YEAR_CONTENT_VERSION),
  years: z.array(z.int()),
  territories: territoryListSchema,
})

/** {@link ContentSources}. */
const sourcesSchema: z.ZodMiniType<ContentSources> = z.strictObject({
  version: z.literal(YEAR_CONTENT_VERSION),
  sources: z.array(registeredSourceSchema),
})

/** {@link ContentElements}. */
const elementsSchema: z.ZodMiniType<ContentElements> = z.strictObject({
  version: z.literal(YEAR_CONTENT_VERSION),
  elements: authorityElementListSchema,
})

/**
 * Sheets before their sources are written back in: only the testimonies' source ids are read here — the rest is read
 * by the sheets' own schema once joined.
 */
const unjoinedCities = z.array(
  z.looseObject({
    testimonies: z.array(z.looseObject({ source: z.string().check(z.minLength(1)) })),
  })
)

/** A year's file before its sources are written back in. */
const yearEnvelopeSchema = z.strictObject({
  version: z.literal(YEAR_CONTENT_VERSION),
  year: z.int(),
  cities: unjoinedCities,
})

/** `spans.json` before its sources are written back in. */
const spanEnvelopeSchema = z.strictObject({
  version: z.literal(YEAR_CONTENT_VERSION),
  cities: unjoinedCities,
})

/**
 * Order two record ids: as numbers when both are, as the CMS's ids are — so a new source lands at the end of the file
 * and a diff is its one line — else as text.
 * @param a - one id
 * @param b - another
 * @returns negative, zero or positive, as `Array.prototype.sort` asks
 */
function byId(a: string, b: string): number {
  const numeric = /^\d+$/
  if (numeric.test(a) && numeric.test(b)) return Number(a) - Number(b)
  return a < b ? -1 : a > b ? 1 : 0
}

/**
 * A sheet as a year's file holds it.
 * @param city - the sheet, its sources written in
 * @returns the sheet, each testimony naming its source by id
 */
function toYearCity(city: ContentCity): YearCity {
  return {
    ...city,
    testimonies: city.testimonies.map((testimony): YearTestimony => ({
      ...testimony,
      source: testimony.source.id,
    })),
  }
}

/**
 * Whether a date is of one year alone.
 * @param city - the sheet
 * @returns `true` for a date alone, or an interval inside one year
 */
function isOfOneYear(city: ContentCity): boolean {
  const { from, to } = yearSpanOf(city.date)
  return from === to
}

/**
 * A source a sheet names, as the register holds one of which nothing more is known.
 * @param source - the source, as a testimony shows it
 * @returns it, its own page's fields unset
 */
function bare(source: ContentSource): RegisteredSource {
  return { ...source, publisher: null, editionYear: null, kind: null, licence: null, copyOf: [] }
}

/**
 * The sources an export's register holds: the base's, when the export read them — all of them, named by a sheet or
 * not; else, for content that carries none (a test's, a file of before CMS-676), those its sheets name, bare.
 * @param content - the export
 * @returns the sources, in no order
 */
function registered(content: ContentFile): RegisteredSource[] {
  if (content.sources !== undefined) return content.sources
  const named = new Map<string, RegisteredSource>()
  for (const city of content.cities)
    for (const { source } of city.testimonies) named.set(source.id, bare(source))
  return [...named.values()]
}

/**
 * Cut an export into its files.
 *
 * **A sheet dated to one year goes in that year's file** — every sheet today; **a sheet over several years goes in
 * `spans.json`**, read with any year: written in each year it covers, it would be copied a file a year, and a year
 * between two files would lose it.
 * @param content - the export, whole: every city sheet, every territory
 * @returns the register, the sources, one file a year, the sheets over several years and the elements
 */
export function splitContent(content: ContentFile): SplitContent {
  const dated = content.cities.filter(isOfOneYear)
  const years = [...new Set(dated.map(({ date }) => yearSpanOf(date).from))].sort((a, b) => a - b)
  return {
    register: {
      version: YEAR_CONTENT_VERSION,
      years,
      territories: content.territories ?? [],
    },
    sources: {
      version: YEAR_CONTENT_VERSION,
      sources: [...registered(content)].sort((a, b) => byId(a.id, b.id)),
    },
    years: years.map((year) => ({
      version: YEAR_CONTENT_VERSION,
      year,
      cities: dated.filter(({ date }) => yearSpanOf(date).from === year).map(toYearCity),
    })),
    spans: {
      version: YEAR_CONTENT_VERSION,
      cities: content.cities.filter((city) => !isOfOneYear(city)).map(toYearCity),
    },
    elements: {
      version: YEAR_CONTENT_VERSION,
      elements: [...(content.elements ?? [])].sort((a, b) => byId(a.id, b.id)),
    },
  }
}

/**
 * Read a fetched value as `register.json`.
 * @param value - the parsed JSON, of no known shape
 * @param where - where it came from, for the message
 * @returns the register
 */
export function parseContentRegister(value: unknown, where: string): ContentRegister {
  return checkPayload('content', where, registerSchema, value)
}

/**
 * Read a fetched value as `sources.json`.
 * @param value - the parsed JSON, of no known shape
 * @param where - where it came from, for the message
 * @returns the sources
 */
export function parseContentSources(value: unknown, where: string): ContentSources {
  return checkPayload('content', where, sourcesSchema, value)
}

/**
 * Read a fetched value as `elements.json`.
 *
 * **An element naming a territory the register lacks, or a line naming a source the register of sources lacks, stops the
 * read**, naming the element: a step shown without the territory or the source it stands on would pass for a step read.
 * @param value - the parsed JSON, of no known shape
 * @param register - `register.json`, read
 * @param sources - `sources.json`, read
 * @param where - where it came from, for the message
 * @returns the elements
 */
export function parseContentElements(
  value: unknown,
  register: ContentRegister,
  sources: ContentSources,
  where: string
): ContentElements {
  const file = checkPayload('content', where, elementsSchema, value)
  const territories = new Set(register.territories.map(({ id }) => id))
  const known = new Set(sources.sources.map(({ id }) => id))
  for (const element of file.elements) {
    const lost =
      [element.territory, element.suzerain].find(
        (territory) => territory !== null && !territories.has(territory)
      ) ?? null
    if (lost !== null)
      throw assetError(
        'content',
        'schema',
        where,
        `element "${element.id}": it names the territory ${String(lost)}, which register.json lacks`
      )
    const line = element.lines.find(({ source }) => !known.has(source))
    if (line !== undefined)
      throw assetError(
        'content',
        'schema',
        where,
        `element "${element.id}": its line names the source "${line.source}", which sources.json lacks`
      )
  }
  return file
}

/**
 * Write the sources back into sheets read from a file, then check them by the sheets' own schema.
 *
 * **A testimony naming a source the register of sources lacks stops the read**, naming the sheet and the id: the two
 * files are of two exports, and a sheet shown without the source it stands on would pass for a sheet read.
 * @param cities - the sheets, each testimony naming its source by id
 * @param sources - `sources.json`, read
 * @param where - where the sheets came from, for the message
 * @returns the city sheets, whole
 */
function joined(
  cities: z.infer<typeof unjoinedCities>,
  sources: ContentSources,
  where: string
): ContentCity[] {
  // A testimony shows of its source what the sheets' schema knows: its id, its title, its author, its address.
  const byKey = new Map(
    sources.sources.map(({ id, title, author, url }): [string, ContentSource] => [
      id,
      { id, title, author, url },
    ])
  )
  const whole = cities.map((city, at) => ({
    ...city,
    testimonies: city.testimonies.map((testimony) => {
      const source = byKey.get(testimony.source)
      if (source === undefined)
        throw assetError(
          'content',
          'schema',
          where,
          `cities[${String(at)}]: its testimony names the source "${testimony.source}", which sources.json lacks`
        )
      return { ...testimony, source }
    }),
  }))
  return checkPayload('content', where, cityListSchema, whole)
}

/**
 * Read a year's file and write its sources back in: the city sheets dated to that year, as the single file held them.
 * @param value - the year's file, parsed JSON of no known shape
 * @param sources - `sources.json`, read
 * @param where - where the year's file came from, for the message
 * @returns the year's city sheets
 */
export function joinYear(value: unknown, sources: ContentSources, where: string): ContentCity[] {
  return joined(checkPayload('content', where, yearEnvelopeSchema, value).cities, sources, where)
}

/**
 * Read `spans.json` and write its sources back in: every sheet over several years.
 * @param value - the file, parsed JSON of no known shape
 * @param sources - `sources.json`, read
 * @param where - where the file came from, for the message
 * @returns the sheets over several years, whatever the years
 */
export function joinSpans(value: unknown, sources: ContentSources, where: string): ContentCity[] {
  return joined(checkPayload('content', where, spanEnvelopeSchema, value).cities, sources, where)
}

/**
 * The sheets a year shows: those dated to it, then the sheets over several years that cover it (`dateCoversYear`, the
 * rule the Cartographer shows a year's cities by).
 * @param ofYear - the year's own sheets, from its file — none for a year the register does not list
 * @param spans - every sheet over several years
 * @param year - the year
 * @returns the year's sheets
 */
export function sheetsOfYear(
  ofYear: readonly ContentCity[],
  spans: readonly ContentCity[],
  year: number
): ContentCity[] {
  return [...ofYear, ...spans.filter(({ date }) => dateCoversYear(date, year))]
}
