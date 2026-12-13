/**
 * The content the atlas shows on the map — events, where they happened, who took part, and where it is
 * written; cities at a date, their importance and what the sources say of them — as the contribution tool exports it
 * (CORE-252, CMS-223, ATLAS-295).
 *
 * **The export prepares the file, the joins done** (the dev, 2026-10-30: *« les données, elles arrivent préparées,
 * comme en GraphQL »*). The contribution keeps sources, places, actors, reasons and event types as records of their
 * own, entered once and pointed to by id; the export joins them once, when it writes, so each event and each city
 * arrives with what it points to written in, and the atlas reads it as it is. The split into an index and bodies per century (`plan.md` P7)
 * waits for the day there are thousands.
 *
 * **Two languages per text, French always there**: French is the contribution's default language, so an entry
 * always has it; English is `null` until someone writes it. What the atlas shows in its place is CMS-227's
 * decision, not this format's.
 *
 * Same shape of schema as `yearFormat.ts`, for the same reasons: `zod/mini`, every object strict, types declared
 * and each schema annotated with its type so the two cannot drift.
 */

import { z } from 'zod/mini'

import { historicalDateSchema, historicalMomentSchema } from '../time/historicalDate'

import { COMMUNITY_WEIGHTS } from './cityCommunity'
import { CITY_IMPORTANCES } from './cityImportance'
import { CHAIN_ENDS } from './hierarchyChain'
import { LINK_NATURES } from './linkNature'
import { NAME_LANGUAGES } from './periodName'
import { SIEGE_ENGINES } from './siegeEngines'
import { WIKIDATA_ID } from './wikidataId'

import type { CommunityWeight } from './cityCommunity'
import type { CityImportance } from './cityImportance'
import type { ChainEnd } from './hierarchyChain'
import type { LinkNature } from './linkNature'
import type { NameForm } from './periodName'
import type { SiegeEngine } from './siegeEngines'
import type { HistoricalDate, HistoricalMoment } from '../time/historicalDate'

/** A text in the two languages of the project. */
export interface LocalizedText {
  /** French — the contribution's default language, always written. */
  fr: string
  /** English, or `null` while nobody has written it. */
  en: string | null
}

/** {@link LocalizedText}. */
const localizedText: z.ZodMiniType<LocalizedText> = z.strictObject({
  fr: z.string().check(z.minLength(1)),
  en: z.nullable(z.string().check(z.minLength(1))),
})

/** A Wikidata entity id, checked in shape only. */
const wikidataId = z.nullable(
  z.string().check(z.regex(WIKIDATA_ID, 'should be a Wikidata id like Q1218'))
)

/** A record's id, as the contribution tool gave it. */
const recordId = z.string().check(z.minLength(1))

/** One line of a name's table of correspondence: a language of the list, and the name as it writes it (CMS-495). */
const nameFormSchema: z.ZodMiniType<NameForm> = z.strictObject({
  language: z.enum(NAME_LANGUAGES),
  form: z.string().check(z.minLength(1)),
})

/**
 * The shapes an event stands on the map as, chosen once per type in the contribution (ATLAS-156): `pin` until a
 * shape is chosen for it, `swords` the crossed swords of a battle, `tower` a siege or a taking, `crown` an accession,
 * `cathedral` a cathedral — first used for a council, kept since for the bishoprics — and `tomb` a death's grave (ATLAS-288, ATLAS-434,
 * the dev, 2026-11-17: « ce que je voudrais, c'est déjà les deux événements, mort et couronnement, qu'on puisse les
 * voir en ligne »), `tiara` the pope's tiara and a crozier — a council's own icon, the cathedral being kept for the
 * bishoprics (ATLAS-476, the dev, 2026-11-18), `oriflamme` a conquest's banner, its cloth forked into two points
 * (ATLAS-477, the dev, 2026-11-20).
 */
export const EVENT_ICONS = [
  'pin',
  'swords',
  'tower',
  'crown',
  'cathedral',
  'tomb',
  'tiara',
  'oriflamme',
] as const

/** One of {@link EVENT_ICONS}. */
export type EventIcon = (typeof EVENT_ICONS)[number]

/** What kind of event it is — a siege, a battle, a treaty. */
export interface ContentEventType {
  /** The record's id in the contribution. */
  id: string
  /** Its name. */
  name: LocalizedText
  /** The shape its events stand on the map as. */
  icon: EventIcon
  /**
   * The colour its events' pins wear, as `#rrggbb` — one per type, so a pin says what kind of event it marks (the dev,
   * 2026-10-27: « une épingle avec une couleur dédiée », ATLAS-298).
   */
  colour: string
}

/** {@link ContentEventType}. */
const eventTypeSchema: z.ZodMiniType<ContentEventType> = z.strictObject({
  id: recordId,
  name: localizedText,
  icon: z.enum(EVENT_ICONS),
  colour: z.string().check(z.regex(/^#[0-9a-f]{6}$/, 'should be a colour like #e3170a')),
})

/** A named point on the map: a city, an abbey, a battlefield. */
export interface ContentPlace {
  /** The record's id in the contribution. */
  id: string
  /** Its name. */
  name: LocalizedText
  /** Longitude, WGS84 degrees. */
  lon: number
  /** Latitude, WGS84 degrees. */
  lat: number
  /** Its Wikidata item, or `null`. */
  wikidata: string | null
  /** When it began to exist, or `null` while nobody has said. */
  existsFrom: HistoricalMoment | null
  /** When it ceased to exist, or `null`: it exists today — a place does not vanish unnoticed (the dev, 2026-10-25). */
  existsTo: HistoricalMoment | null
}

/** {@link ContentPlace}. */
const placeSchema: z.ZodMiniType<ContentPlace> = z.strictObject({
  id: recordId,
  name: localizedText,
  lon: z.number().check(z.gte(-180), z.lte(180)),
  lat: z.number().check(z.gte(-90), z.lte(90)),
  wikidata: wikidataId,
  existsFrom: z.nullable(historicalMomentSchema),
  existsTo: z.nullable(historicalMomentSchema),
})

/** Who took part: a person or a house. */
export interface ContentActor {
  /** The record's id in the contribution. */
  id: string
  /** The name, as it is usually written. */
  name: LocalizedText
  /** A person, or a house — the sources say one or the other. */
  kind: 'person' | 'house'
  /** Its Wikidata item, or `null`. */
  wikidata: string | null
}

/** {@link ContentActor}. */
const actorSchema: z.ZodMiniType<ContentActor> = z.strictObject({
  id: recordId,
  name: localizedText,
  kind: z.enum(['person', 'house']),
  wikidata: wikidataId,
})

/** Where something is written — a chronicle, an atlas, an encyclopaedia article. */
export interface ContentSource {
  /** The record's id in the contribution. */
  id: string
  /** Its title. */
  title: string
  /** Its author, or `null` when it has none (an anonymous chronicle, a crowd database). */
  author: string | null
  /**
   * Where it can be found, as the contribution wrote it — a web address, a path of the disk, « URL (copie de …) » — or
   * `null`. **Any text** (the dev, 2026-12-13: one field never stops the whole export); what a page may link to is
   * {@link onlineAddress}'s answer.
   */
  url: string | null
}

/**
 * The address a page may link a source to: its `url` when it is a web address (`http:` or `https:`), `null` otherwise —
 * a path of the author's disk is not published as a link, and no other scheme (`javascript:`) becomes one.
 * @param url - the source's `url`, as the contribution wrote it
 * @returns the web address, or `null`
 */
export function onlineAddress(url: string | null): string | null {
  if (url === null) return null
  try {
    const { protocol } = new URL(url)
    return protocol === 'http:' || protocol === 'https:' ? url : null
  } catch {
    // Not an address at all — a path, a note: nothing to link to, and the text stays in the export as written.
    return null
  }
}

/** {@link ContentSource}. */
export const sourceSchema: z.ZodMiniType<ContentSource> = z.strictObject({
  id: recordId,
  title: z.string().check(z.minLength(1)),
  author: z.nullable(z.string().check(z.minLength(1))),
  url: z.nullable(z.string().check(z.minLength(1))),
})

/**
 * What kind of source it is, as the contribution files it: a document of the time, an historian's atlas, a scholarly
 * work, an encyclopaedia, a collaborative database — what a year's bibliography is ordered by (ATLAS-617).
 */
export const SOURCE_KINDS = [
  'primary',
  'historian-atlas',
  'scholarly',
  'encyclopaedia',
  'crowd-database',
  // CMS-701: a map on its own — a file of Commons, a plate taken out of its atlas
  'map',
] as const

/** One of {@link SOURCE_KINDS}. */
export type SourceKind = (typeof SOURCE_KINDS)[number]

/** The licence a source is under, as the contribution files it — what says whether a map may be traced over it. */
export const SOURCE_LICENCES = [
  'public-domain',
  'cc0',
  'cc-by',
  'cc-by-sa',
  // CMS-701: commercial use or changes forbidden
  'cc-by-nc',
  'cc-by-nc-sa',
  'cc-by-nd',
  'cc-by-nc-nd',
  'all-rights-reserved',
] as const

/** One of {@link SOURCE_LICENCES}. */
export type SourceLicence = (typeof SOURCE_LICENCES)[number]

/**
 * A source as the register of sources holds it (CMS-676): what a testimony shows of it, and what its own page and a
 * year's bibliography say — each `null` while the contribution has not filed it.
 */
export interface RegisteredSource extends ContentSource {
  /**
   * What the reader is shown: the work and the page where the information is (CMS-711, the dev, 2026-12-13), or
   * `null`. Absent from a file exported before it — the field is added, the format kept.
   */
  citation?: string | null
  /** Its publisher, or `null`. */
  publisher: string | null
  /** The year of the edition read, or `null`. */
  editionYear: number | null
  /** What kind of source it is, or `null`. */
  kind: SourceKind | null
  /** Its licence, or `null`. */
  licence: SourceLicence | null
  /** The ids of the sources it repeats — a map redrawn from an atlas; none for most. */
  copyOf: string[]
}

/** {@link RegisteredSource}. */
export const registeredSourceSchema: z.ZodMiniType<RegisteredSource> = z.strictObject({
  id: recordId,
  title: z.string().check(z.minLength(1)),
  author: z.nullable(z.string().check(z.minLength(1))),
  url: z.nullable(z.string().check(z.minLength(1))),
  citation: z.exactOptional(z.nullable(z.string().check(z.minLength(1)))),
  publisher: z.nullable(z.string().check(z.minLength(1))),
  editionYear: z.nullable(z.int()),
  kind: z.nullable(z.enum(SOURCE_KINDS)),
  licence: z.nullable(z.enum(SOURCE_LICENCES)),
  copyOf: z.array(recordId),
})

/** Something that happened at a date and a place. */
export interface ContentEvent {
  /** The record's id in the contribution. */
  id: string
  /** Its title. */
  title: LocalizedText
  /** What kind of event it is. */
  type: ContentEventType
  /** When — an instant or an interval, each end as precise as it is known. */
  date: HistoricalDate
  /** Where, or `null` while no place is set — such an event is listed, not pinned. */
  place: ContentPlace | null
  /** Who took part. */
  actors: ContentActor[]
  /** What happened, in a few sentences; `null` while nothing is written. */
  description: LocalizedText | null
  /** Where it is written. */
  sources: ContentSource[]
  /** Its Wikidata item, or `null`. */
  wikidata: string | null
  /**
   * The artillery in front of its tower, chosen by its date (`siegeEngines`); `null` when its type draws no tower, or
   * when no period of use covers its date — the map then shows the tower alone (the dev, 2026-10-27).
   */
  engine: SiegeEngine | null
}

/** {@link ContentEvent}. */
const eventSchema: z.ZodMiniType<ContentEvent> = z.strictObject({
  id: recordId,
  title: localizedText,
  type: eventTypeSchema,
  date: historicalDateSchema,
  place: z.nullable(placeSchema),
  actors: z.array(actorSchema),
  description: z.nullable(localizedText),
  sources: z.array(sourceSchema),
  wikidata: wikidataId,
  engine: z.nullable(z.enum(SIEGE_ENGINES)),
})

/** What a source says of a city, by what it speaks about: the one value its subject names. */
export type ContentTestimonyValue =
  /** How many people lived there. */
  | { subject: 'population'; population: number }
  /** Which order of city it was. */
  | { subject: 'importance'; importance: CityImportance }
  /** One reason for its importance, named. */
  | { subject: 'reason'; reason: LocalizedText }
  /**
   * Which polity held it at that date (CMS-335); `byDistrict` when the source proves the lord of the city's district,
   * not the city by name — the holder inferred (CMS-507), absent when the city itself is attested.
   */
  | { subject: 'holder'; holder: ContentHolder; byDistrict?: true }
  /** A religious community there at that date, by its confession, named (CMS-433). */
  | { subject: 'community'; confession: LocalizedText }

/** One line of what the sources say of a city: the source written in, what it says, where, and in its own words. */
export type ContentTestimony = ContentTestimonyValue & {
  /** The source. */
  source: ContentSource
  /** Where in it — a page, a line, a column — or `null`. */
  where: string | null
  /** The source's own words, quoted, or `null`. */
  quotation: string | null
}

/** A territory number of the CMS: a whole number from one. */
const territoryNumber = z.int().check(z.gte(1))

/** A polity that held a city at a date — « tenue par » (CMS-335). */
export interface ContentHolder {
  /** Its name, as entered in the contribution. */
  name: string
  /** Its Wikidata id — what a map's polity is compared by first — or `null` for a polity that has none. */
  wikidata: string | null
  /**
   * The number of its territory in the CMS — what a map's polity is compared by when either has no Wikidata id
   * (CARTO-591, the dev, 2026-11-28: « le CMS id pris en compte si pas de wikidata ID … partout »). Absent for a
   * holder typed as text, which has no territory, and from an export written before.
   */
  territory?: number
}

/** {@link ContentHolder}. */
const holderSchema: z.ZodMiniType<ContentHolder> = z.strictObject({
  name: z.string().check(z.minLength(1)),
  wikidata: wikidataId,
  territory: z.exactOptional(territoryNumber),
})

/** {@link ContentTestimony}. */
const testimonySchema: z.ZodMiniType<ContentTestimony> = z.discriminatedUnion('subject', [
  z.strictObject({
    source: sourceSchema,
    where: z.nullable(z.string()),
    quotation: z.nullable(z.string()),
    subject: z.literal('population'),
    population: z.int().check(z.gte(0)),
  }),
  z.strictObject({
    source: sourceSchema,
    where: z.nullable(z.string()),
    quotation: z.nullable(z.string()),
    subject: z.literal('importance'),
    importance: z.enum(CITY_IMPORTANCES),
  }),
  z.strictObject({
    source: sourceSchema,
    where: z.nullable(z.string()),
    quotation: z.nullable(z.string()),
    subject: z.literal('reason'),
    reason: localizedText,
  }),
  z.strictObject({
    source: sourceSchema,
    where: z.nullable(z.string()),
    quotation: z.nullable(z.string()),
    subject: z.literal('holder'),
    holder: holderSchema,
    byDistrict: z.exactOptional(z.literal(true)),
  }),
  z.strictObject({
    source: sourceSchema,
    where: z.nullable(z.string()),
    quotation: z.nullable(z.string()),
    subject: z.literal('community'),
    confession: localizedText,
  }),
])

/**
 * One title of a city's hierarchical chain, as the map compares it: its name, its territory's Wikidata id, and its
 * territory's number in the CMS — the map's polity compared by the id first, by the number where the id is missing
 * (CARTO-450, `data/territoryMatch`).
 */
export interface ContentChainTitle {
  /**
   * The title's id in the CMS — what a link of the export names its vassal and its suzerain by (CMS-676), so a step of
   * a chain is tied to the links, and the sources, that say it; absent from an export written before it.
   */
  id?: string
  /** The title's name, as the contribution writes it: « Mathias II — comté de Nantes, 1084–1103 ». */
  name: string
  /** The Wikidata id of the territory it holds — what a map's polity is compared by — or `null` when it has none. */
  wikidata: string | null
  /** The number of the territory it holds in the CMS; absent from an export written before CARTO-450. */
  territory?: number
  /**
   * The kind of the territory it holds, as the CMS stores it — the title's rank, which the chain's coherence is
   * checked by (CARTO-491, `data/ranks`); absent from an export written before it.
   */
  kind?: string
}

/** What a chain's title and a link's title share: everything but the id, which a link's title always carries. */
const titleFields = {
  name: z.string().check(z.minLength(1)),
  wikidata: wikidataId,
  territory: z.exactOptional(territoryNumber),
  kind: z.exactOptional(z.string().check(z.minLength(1))),
}

/** {@link ContentChainTitle}. */
const chainTitleSchema: z.ZodMiniType<ContentChainTitle> = z.strictObject({
  id: z.exactOptional(recordId),
  ...titleFields,
})

/** A title a link of the export names: a chain's title, its id always written. */
export type ContentLinkTitle = ContentChainTitle & {
  /** The title's id in the CMS. */
  id: string
}

/** {@link ContentLinkTitle}. */
const linkTitleSchema: z.ZodMiniType<ContentLinkTitle> = z.strictObject({
  id: recordId,
  ...titleFields,
})

/** One source line of a hierarchical link: a source that says it, where, and in which words. */
export interface ContentLinkLine {
  /** The source, by its id in the register of sources. */
  source: string
  /** Where the source says it — a page, a column — or `null`. */
  where: string | null
  /** The source's own words, or `null` when none was copied. */
  quotation: string | null
  /** The name as the source writes the person or the land, or `null`. */
  asWritten: string | null
}

/** {@link ContentLinkLine}. */
const linkLineSchema: z.ZodMiniType<ContentLinkLine> = z.strictObject({
  source: recordId,
  where: z.nullable(z.string().check(z.minLength(1))),
  quotation: z.nullable(z.string().check(z.minLength(1))),
  asWritten: z.nullable(z.string().check(z.minLength(1))),
})

/**
 * A hierarchical link as the base holds it (CMS-676): a title answering to another over a period, **with the sources
 * that say it** — what a page of sources shows under a step of a city's chain. Every link is written, the homages the
 * map does not follow too: its `nature` says which.
 */
export interface ContentLink {
  /** The link's id in the CMS. */
  id: string
  /** The title that answers, by its id. */
  vassal: string
  /** The title it answers to, by its id — or `null` when a source states it answers to no one. */
  suzerain: string | null
  /** An effective subjection, which the chains follow, or a homage or tribute alone. */
  nature: LinkNature
  /** When it holds. */
  date: HistoricalDate
  /** What the sources say, one line a source — empty for a link entered before its source. */
  lines: ContentLinkLine[]
}

/** {@link ContentLink}. */
const linkSchema: z.ZodMiniType<ContentLink> = z.strictObject({
  id: recordId,
  vassal: recordId,
  suzerain: z.nullable(recordId),
  nature: z.enum(LINK_NATURES),
  date: historicalDateSchema,
  lines: z.array(linkLineSchema),
})

/** The hierarchical links of the base, and the titles they name (CMS-676). */
export interface ContentHierarchy {
  /** Every title a link names, by ascending id. */
  titles: ContentLinkTitle[]
  /** Every link, by ascending id. */
  links: ContentLink[]
}

/** {@link ContentHierarchy}. */
export const hierarchySchema: z.ZodMiniType<ContentHierarchy> = z.strictObject({
  titles: z.array(linkTitleSchema),
  links: z.array(linkSchema),
})

/** The titles the links name, as `links.json` lists them. */
export const linkTitleListSchema: z.ZodMiniType<ContentLinkTitle[]> = z.array(linkTitleSchema)

/** The links, as `links.json` lists them. */
export const linkListSchema: z.ZodMiniType<ContentLink[]> = z.array(linkSchema)

/** A territory of the CMS, as the Cartographer offers it to a polity of the map (CARTO-450). */
export interface ContentTerritory {
  /** Its number in the CMS. */
  id: number
  /** Its name, in French — the contribution's language. */
  name: string
  /** Its Wikidata id, or `null` when it has none. */
  wikidata: string | null
  /**
   * Its kind, as the CMS stores it — a rank (`county`, `emirate`) or what only the register holds (`city`, `office`):
   * what the Cartographer proposes as a polity's rank (CARTO-488). Absent from an export written before it.
   */
  kind?: string
  /** The year it exists from, `null` when the CMS gives none; absent from an export written before CARTO-488. */
  existsFrom?: number | null
  /** The year it exists to, `null` when the CMS gives none; absent from an export written before CARTO-488. */
  existsTo?: number | null
  /**
   * Its name in the languages other than French, one form a language (CMS-495) — empty while none is contributed;
   * absent from an export written before it.
   */
  names?: NameForm[]
}

/** {@link ContentTerritory}. */
const territorySchema: z.ZodMiniType<ContentTerritory> = z.strictObject({
  id: territoryNumber,
  name: z.string().check(z.minLength(1)),
  wikidata: wikidataId,
  kind: z.exactOptional(z.string().check(z.minLength(1))),
  existsFrom: z.exactOptional(z.nullable(z.int())),
  existsTo: z.exactOptional(z.nullable(z.int())),
  names: z.exactOptional(z.array(nameFormSchema)),
})

/** A list of the CMS's territories. */
export const territoryListSchema: z.ZodMiniType<ContentTerritory[]> = z.array(territorySchema)

/**
 * The CMS's territories in a value read from outside — the Cartographer's live reading of the CMS (CARTO-568), held in
 * the same shape as the export's.
 * @param value - the value, as JSON parsed it
 * @returns the territories, or `null` when it is not a list of them
 */
export function contentTerritoriesIn(value: unknown): ContentTerritory[] | null {
  const read = territoryListSchema.safeParse(value)
  return read.success ? read.data : null
}

/**
 * One reading of a city's hierarchical chain at its sheet's year (CMS-422, CARTO-435): the titles from its holder's
 * up, and why it stops — computed by `data/hierarchyChain` at the export, never typed. Two readings or more when the
 * sources diverge.
 */
export interface ContentChainReading {
  /** The titles, the holder's first. */
  titles: ContentChainTitle[]
  /** Why it stops: a sovereign, « beyond, we do not know », or links that contradict one another. */
  end: ChainEnd
}

/** {@link ContentChainReading}. */
const chainReadingSchema: z.ZodMiniType<ContentChainReading> = z.strictObject({
  titles: z.array(chainTitleSchema).check(z.minLength(1)),
  end: z.enum(CHAIN_ENDS),
})

/**
 * A religious community attested in a city at a date (CMS-433): its confession named, its weight, and whether a source
 * says that weight — the atlas is to show a supposed one as uncertain (the dev, 2026-11-13).
 */
export interface ContentCommunity {
  /** Its confession, named. */
  confession: LocalizedText
  /** The larger part of the city, or a quarter, a minority. */
  weight: CommunityWeight
  /** Whether a source says that weight; `false` when it is the contributor's reading. */
  weightAttested: boolean
}

/** {@link ContentCommunity}. */
const communitySchema: z.ZodMiniType<ContentCommunity> = z.strictObject({
  confession: localizedText,
  weight: z.enum(COMMUNITY_WEIGHTS),
  weightAttested: z.boolean(),
})

/**
 * A city at a date — « Rome en 1100 » — as the atlas will draw it (ATLAS-295): the point and the name together, by
 * order of importance as the zoom closes in. The atlas reads it already; it draws no city yet.
 */
export interface ContentCity {
  /** The sheet's id in the contribution. */
  id: string
  /** The place, written in: its name, its position. */
  place: ContentPlace
  /**
   * The name the place bore at the sheet's date (CMS-495) — its form in each language contributed, « Ancyre » for
   * Ankara in 1100 — or `null` when its sheet names none: the map then writes the place's own name.
   */
  periodName: NameForm[] | null
  /** When the sheet holds: a year alone counts for that year, an interval for every year it covers. */
  date: HistoricalDate
  /** Its order on the map: a capital from afar, a large city as the zoom closes in, a city close up. */
  importance: CityImportance
  /** Why it has that importance, named. */
  reasons: LocalizedText[]
  /** What the sources say of it — the « why » the atlas can show on a click. */
  testimonies: ContentTestimony[]
  /** The polity that held it at that date, or `null` before it is entered (CMS-335). */
  holder: ContentHolder | null
  /**
   * Its hierarchical chain at the sheet's year (CARTO-435), from the title its sheet names as holder — every reading
   * kept — or `null` while its sheet names no title.
   */
  chain: ContentChainReading[] | null
  /** The religious communities attested there (CMS-433); none before they are entered. */
  communities: ContentCommunity[]
  /**
   * Whether the atlas shows it (CMS-391, the dev, 2026-11-08: the historian's research brought too many cities to show
   * them all) — ticked on its sheet, unticked by default. Every city still reaches the Cartographer, for the borders.
   */
  showInAtlas: boolean
}

/** {@link ContentCity}. */
const citySchema: z.ZodMiniType<ContentCity> = z.strictObject({
  id: recordId,
  place: placeSchema,
  periodName: z.nullable(z.array(nameFormSchema).check(z.minLength(1))),
  date: historicalDateSchema,
  importance: z.enum(CITY_IMPORTANCES),
  reasons: z.array(localizedText),
  testimonies: z.array(testimonySchema),
  holder: z.nullable(holderSchema),
  chain: z.nullable(z.array(chainReadingSchema).check(z.minLength(1))),
  communities: z.array(communitySchema),
  showInAtlas: z.boolean(),
})

/** A list of city sheets, each read whole — what a year's file holds once its sources are written back in (CMS-676). */
export const cityListSchema: z.ZodMiniType<ContentCity[]> = z.array(citySchema)

/**
 * The contribution's export — its events and its cities at a date. Written twice, one file per reader (CMS-223):
 * `content/atlas.json`, the cities the atlas shows, and `content/cartographer.json`, every city sheet.
 */
export interface ContentFile {
  /** Format version, so a reader can refuse a shape it does not know. */
  version: number
  /** Every event, in the order the export wrote them. */
  events: ContentEvent[]
  /** Every city at a date, in the order the export wrote them. */
  cities: ContentCity[]
  /**
   * Every territory of the CMS, for a polity of the map to be tied to one (CARTO-450); absent from an export written
   * before it. Added without a version: a reader of 9 that knows it reads both, and the atlas never looks at it.
   */
  territories?: ContentTerritory[]
  /**
   * Every source of the base, with what its page says of it (CMS-676) — what the export reads to write the register of
   * sources. In neither single file: the atlas's is written without it.
   */
  sources?: RegisteredSource[]
  /**
   * The hierarchical links with their sources, and the titles they name (CMS-676) — what the export reads to write
   * `links.json`. In neither single file, as the sources.
   */
  hierarchy?: ContentHierarchy
}

/**
 * The version this code writes and reads — 2 since the event type carries its icon (2026-10-26), 3 since an event
 * carries its siege engine (2026-10-27, ATLAS-286), 4 since the event type carries its pins' colour (2026-10-27,
 * ATLAS-298), 5 since the file carries the cities at a date (2026-10-30, ATLAS-295), 6 since a city carries its holder
 * and a source line its quotation (2026-11-02, CMS-335), 7 since a city says whether the atlas shows it (2026-11-08,
 * CMS-391), 8 since a city carries its religious communities (2026-11-13, CMS-433), 9 since a city carries its hierarchical
 * chain (2026-11-15, CARTO-435), 10 since a city carries its name of the time (2026-11-22, CMS-495) — an
 * export of 9 is refused, and a new export mends it.
 */
export const CONTENT_FORMAT_VERSION = 10

/** {@link ContentFile}. The writer's version and the reader's are one constant, so a bump cannot split them. */
export const contentFileSchema: z.ZodMiniType<ContentFile> = z.strictObject({
  version: z.literal(CONTENT_FORMAT_VERSION),
  events: z.array(eventSchema),
  cities: z.array(citySchema),
  territories: z.exactOptional(z.array(territorySchema)),
  sources: z.exactOptional(z.array(registeredSourceSchema)),
  hierarchy: z.exactOptional(hierarchySchema),
})
