/**
 * A map confronted with the CMS (CARTO-568, `s10`'s « the map against the CMS »). The dev's calls: the CMS is the only
 * source of truth (2026-11-25); the map keeps each territory's name and dates, aligned on the CMS's (2026-11-27). **They are
 * locked no more** (the dev, 2026-12-23): either side is corrected, then the two synchronised (`territorySync`).
 *
 * - a territory tied by **its record's number** is aligned with the others at once;
 * - a territory tied by **its Wikidata item only** is aligned one at a time, on the author's click — Cliopatria's items are
 *   sometimes wrong (« Buyid Dynasty » carries the Abbasid Caliphate's) — and aligning it writes the number;
 * - the name taken is the CMS's French one, the register's own;
 * - **a date the CMS does not have is never erased**: the map keeps its own, editable, listed « to enter in the CMS ».
 *
 * Pure: the records are read by the caller, live from the CMS.
 */

import type { ContentTerritory } from './contentFormat'
import type { YearTerritory } from './yearFormat'

/** The two dates a territory and a record both carry. */
export type DateField = 'existsFrom' | 'existsTo'

/** The dates, in the form's order. */
const DATE_FIELDS: readonly DateField[] = ['existsFrom', 'existsTo']

/** A territory of the map, as a check names it. */
export interface TerritoryNamed {
  /** Its id on the map. */
  readonly id: string
  /** Its name on the map. */
  readonly name: string
}

/** A territory tied to nothing in the CMS. */
export interface UntiedTerritory extends TerritoryNamed {
  /**
   * Why: `none` — neither a number nor a Wikidata item the CMS knows; `missing` — it carries a number no record of the
   * CMS has any more (removed or merged since).
   */
  readonly reason: 'none' | 'missing'
  /** The number it carries, when `missing`. */
  readonly cmsId?: number
}

/** A territory tied to a record of the CMS, and how far apart the two are. */
export interface TiedTerritory extends TerritoryNamed {
  /** The record. */
  readonly cms: ContentTerritory
  /** How it is tied: by its record's number, or by its Wikidata item only. */
  readonly tie: 'number' | 'wikidata'
  /** Whether its name is not the CMS's French name. */
  readonly nameDiffers: boolean
  /**
   * Whether it carries another Wikidata item than its record's — a territory tied by number to one record and, by
   * `territoryMatch.sameTerritory` (Wikidata first, the dev's rule of 2026-11-16), to another: the atlas would name it
   * after that other one. Aligning writes the record's item.
   */
  readonly wikidataDiffers: boolean
  /** The dates the CMS gives and the map writes otherwise. */
  readonly datesDiffer: readonly DateField[]
  /** The dates the map gives and the CMS does not — kept on the map, to enter in the CMS. */
  readonly missingInCms: readonly DateField[]
}

/** A map confronted with the CMS, in the map's order within each group. */
export interface MapAlignment {
  /** The territories tied to nothing. */
  readonly untied: readonly UntiedTerritory[]
  /** Tied by number, and apart from the CMS in their name or a date: aligned all at once. */
  readonly toAlign: readonly TiedTerritory[]
  /** Tied by their Wikidata item only: each aligned on the author's click, which writes its number. */
  readonly toConfirm: readonly TiedTerritory[]
  /** Tied by number, with a date the CMS lacks — whether or not anything else differs. */
  readonly toEnterInCms: readonly TiedTerritory[]
}

/**
 * A record's date, an export written before CARTO-488 carrying none read as « none given ».
 * @param record - the record
 * @param field - which date
 * @returns the year, or `null`
 */
function cmsDate(record: ContentTerritory, field: DateField): number | null {
  return record[field] ?? null
}

/**
 * How a territory is tied to the CMS: by its number when it carries one — the author's or the alignment's choice —, else
 * by its Wikidata item.
 * @param territory - the territory
 * @param byNumber - the records by number
 * @param byWikidata - the records by Wikidata item
 * @returns the record and the tie, `missing` for a number the CMS no longer has, or `null` when nothing ties it
 */
function tieOf(
  territory: Pick<YearTerritory, 'wikidata' | 'cmsId'>,
  byNumber: ReadonlyMap<number, ContentTerritory>,
  byWikidata: ReadonlyMap<string, ContentTerritory>
): { cms: ContentTerritory; tie: TiedTerritory['tie'] } | 'missing' | null {
  if (territory.cmsId !== undefined) {
    const cms = byNumber.get(territory.cmsId)
    return cms === undefined ? 'missing' : { cms, tie: 'number' }
  }
  const cms = territory.wikidata === null ? undefined : byWikidata.get(territory.wikidata)
  return cms === undefined ? null : { cms, tie: 'wikidata' }
}

/**
 * Whether a territory and its record carry two different Wikidata items — the case where the number ties one record
 * and `sameTerritory`, which compares the items first, another.
 * @param territory - the territory
 * @param cms - its record
 * @returns whether both carry an item, and they differ
 */
function wikidataConflict(
  territory: Pick<YearTerritory, 'wikidata'>,
  cms: Pick<ContentTerritory, 'wikidata'>
): boolean {
  return territory.wikidata !== null && cms.wikidata !== null && territory.wikidata !== cms.wikidata
}

/**
 * A tied territory's distance from its record.
 * @param territory - the territory
 * @param cms - its record
 * @param tie - how it is tied
 * @returns the comparison
 */
function compare(
  territory: YearTerritory,
  cms: ContentTerritory,
  tie: TiedTerritory['tie']
): TiedTerritory {
  return {
    id: territory.id,
    name: territory.name,
    cms,
    tie,
    nameDiffers: territory.name !== cms.name,
    wikidataDiffers: wikidataConflict(territory, cms),
    datesDiffer: DATE_FIELDS.filter((field) => {
      const given = cmsDate(cms, field)
      return given !== null && given !== territory[field]
    }),
    missingInCms: DATE_FIELDS.filter(
      (field) => cmsDate(cms, field) === null && territory[field] !== null
    ),
  }
}

/**
 * Whether a tied territory has something to align: its name, its Wikidata item or a date the CMS gives.
 * @param tied - the comparison
 * @returns whether aligning would change it
 */
function isApart(tied: TiedTerritory): boolean {
  return tied.nameDiffers || tied.wikidataDiffers || tied.datesDiffer.length > 0
}

/** The four groups, as `alignMap` fills them. */
interface Groups {
  /** {@link MapAlignment.untied}. */
  untied: UntiedTerritory[]
  /** {@link MapAlignment.toAlign}. */
  toAlign: TiedTerritory[]
  /** {@link MapAlignment.toConfirm}. */
  toConfirm: TiedTerritory[]
  /** {@link MapAlignment.toEnterInCms}. */
  toEnterInCms: TiedTerritory[]
}

/**
 * Put one territory in its groups.
 * @param territory - the territory
 * @param found - how it is tied, `tieOf`'s
 * @param groups - the groups, filled in place
 */
function place(territory: YearTerritory, found: ReturnType<typeof tieOf>, groups: Groups): void {
  if (found === null || found === 'missing') {
    groups.untied.push({
      id: territory.id,
      name: territory.name,
      reason: found === null ? 'none' : 'missing',
      ...(found === 'missing' && territory.cmsId !== undefined ? { cmsId: territory.cmsId } : {}),
    })
    return
  }
  const tied = compare(territory, found.cms, found.tie)
  if (tied.tie === 'wikidata') {
    groups.toConfirm.push(tied)
    return
  }
  if (isApart(tied)) groups.toAlign.push(tied)
  if (tied.missingInCms.length > 0) groups.toEnterInCms.push(tied)
}

/**
 * Confront a map's territories with the CMS's records.
 * @param territories - the map's territories
 * @param records - every record of the CMS, read live
 * @returns the four groups
 */
export function alignMap(
  territories: readonly YearTerritory[],
  records: readonly ContentTerritory[]
): MapAlignment {
  const byNumber = new Map(records.map((record) => [record.id, record]))
  const byWikidata = new Map<string, ContentTerritory>()
  for (const record of records) {
    if (record.wikidata !== null) byWikidata.set(record.wikidata, record)
  }
  const groups: Groups = { untied: [], toAlign: [], toConfirm: [], toEnterInCms: [] }
  for (const territory of territories)
    place(territory, tieOf(territory, byNumber, byWikidata), groups)
  return groups
}

/**
 * A territory aligned on its record: the CMS's French name, its number, its Wikidata item when it has one — so the tie
 * by number and `sameTerritory`'s by item name the same record — and every date the CMS gives; a date or an item it
 * lacks stays the map's (the dev, 2026-11-27: nothing erased, nothing invented).
 * @param territory - the territory
 * @param cms - its record
 * @returns the territory aligned, a new object
 */
export function alignedTerritory(territory: YearTerritory, cms: ContentTerritory): YearTerritory {
  return {
    ...territory,
    name: cms.name,
    cmsId: cms.id,
    wikidata: cms.wikidata ?? territory.wikidata,
    existsFrom: cmsDate(cms, 'existsFrom') ?? territory.existsFrom,
    existsTo: cmsDate(cms, 'existsTo') ?? territory.existsTo,
  }
}
