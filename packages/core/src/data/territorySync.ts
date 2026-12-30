/**
 * A territory of a map and its record of the CMS, brought to the same values (CARTO-794, the dialogue « Synchronize
 * territory »). The dev's calls, 2026-12-23:
 *
 * - the two find each other **by an identifier, never by a name**: the Wikidata item, else the record's number;
 * - the right value is sometimes the map's, sometimes the CMS's: **the author picks a side, field by field**, and the
 *   value picked is written on both; a field not picked stays as it is on each side;
 * - **nothing is forbidden**: the dialogue creates, corrects and completes, so either side can be picked whatever it
 *   holds — an empty one empties the other, a suzerain drawn on the map replaces the one the CMS gives.
 *
 * What a side cannot *name* is not a refusal but something to do first: a suzerain the other side does not know yet.
 *
 * Pure: the record is read by the caller, live from the CMS, and what is to be written is handed back.
 */

import type { ContentTerritory } from './contentFormat'
import type { YearTerritory } from './yearFormat'

/** The fields the two sides share, in the order of the record — the CMS's page and the Cartographer's form (CARTO-843). */
export const SYNC_FIELDS = [
  'name',
  'shortName',
  'nameEn',
  'shortNameEn',
  'rank',
  'existsFrom',
  'existsTo',
  'wikidata',
  'suzerain',
  'colour',
  'cmsId',
] as const

/** One of {@link SYNC_FIELDS}. */
export type SyncField = (typeof SYNC_FIELDS)[number]

/** A side of the dialogue. */
export type SyncSide = 'map' | 'cms'

/** What has to be done before the other side can hold a value. */
export type SyncFirst =
  /** Tie the map's suzerain to its record: the CMS has no number to name it by. */
  | 'tieSuzerain'
  /** Draw the CMS's suzerain on this map: no territory here is that record. */
  | 'drawSuzerain'

/** What a side holds for a field. */
export interface SyncCell {
  /** The value, `null` for none. A suzerain is its record's number in the CMS, or « sovereign ». */
  readonly value: string | number | null
  /** What has to be done before the other side can take it, or `null`. */
  readonly first: SyncFirst | null
}

/** A field, as the two sides hold it. */
export interface SyncRow {
  /** The field. */
  readonly field: SyncField
  /** The map's side. */
  readonly map: SyncCell
  /** The CMS's side. */
  readonly cms: SyncCell
  /** Whether the two hold the same value. */
  readonly same: boolean
}

/** A record of the CMS, with what the dialogue compares beyond the export's shape. */
export interface SyncTerritory extends Omit<ContentTerritory, 'colour'> {
  /** Its French short name, or `null`. */
  readonly shortName: string | null
  /** Its English name, or `null` (CARTO-843). */
  readonly nameEn: string | null
  /** Its English short name, or `null` (CARTO-840). */
  readonly shortNameEn: string | null
  /** The colour it wears in the map's year (CMS-832), as a map holds one — a hex string, or « no colour » —, or `null`. */
  readonly colour: string | null
  /** The number of its suzerain in the map's year, « sovereign », or `null` when the CMS does not know. */
  readonly suzerain: number | 'sovereign' | null
  /** That suzerain's French name, or `null`. */
  readonly suzerainName: string | null
}

/** The side picked for each field; a field absent is left as it is. */
export type SyncPicks = Partial<Record<SyncField, SyncSide>>

/** What is written on a side, by field: `null` empties it. */
export type SyncValues = Partial<Record<SyncField, string | number | null>>

/** What is to be written on each side — only what changes there. */
export interface SyncWrites {
  /** On the territory of the map; its suzerain is a record's number. */
  readonly map: SyncValues
  /** On the record of the CMS. */
  readonly cms: SyncValues
}

/**
 * A side's value as a cell, a blank text read as none.
 * @param value - the value
 * @returns the cell
 */
function cell(value: string | number | null | undefined): SyncCell {
  const held = typeof value === 'string' ? value.trim() : (value ?? null)
  return { value: held === '' ? null : held, first: null }
}

/**
 * The map's suzerain, as the CMS names it.
 * @param territory - the territory
 * @param territories - the map's territories
 * @returns the cell
 */
function mapSuzerain(territory: YearTerritory, territories: readonly YearTerritory[]): SyncCell {
  if (territory.suzerain === null) return cell('sovereign')
  const record = territories.find(({ id }) => id === territory.suzerain)?.cmsId ?? null
  return { value: record, first: record === null ? 'tieSuzerain' : null }
}

/**
 * The CMS's suzerain, as the map names it.
 * @param suzerain - its record's number, « sovereign », or `null` when the CMS does not know
 * @param territories - the map's territories
 * @returns the cell
 */
function cmsSuzerain(
  suzerain: SyncTerritory['suzerain'],
  territories: readonly YearTerritory[]
): SyncCell {
  const drawn =
    typeof suzerain !== 'number' || territories.some(({ cmsId: record }) => record === suzerain)
  return { value: suzerain, first: drawn ? null : 'drawSuzerain' }
}

/**
 * The record of the CMS a territory is tied to — by its Wikidata item, else by the number it carries, the dev's rule of
 * 2026-11-16 and 2026-12-23. Never by its name.
 * @param territory - the territory
 * @param records - every record of the CMS
 * @returns the record, or `null`: the author looks for it, or creates it
 */
export function tiedTerritory<Territory extends Pick<ContentTerritory, 'id' | 'wikidata'>>(
  territory: Pick<YearTerritory, 'wikidata' | 'cmsId'>,
  records: readonly Territory[]
): Territory | null {
  const byItem =
    territory.wikidata === null
      ? undefined
      : records.find(({ wikidata }) => wikidata === territory.wikidata)
  return byItem ?? records.find(({ id }) => id === territory.cmsId) ?? null
}

/**
 * The dialogue's rows: each field as the map and the CMS hold it.
 * @param territory - the territory
 * @param territories - the map's territories, it among them
 * @param record - the record it is tied to
 * @returns one row a field, in {@link SYNC_FIELDS}' order
 */
export function syncRows(
  territory: YearTerritory,
  territories: readonly YearTerritory[],
  record: SyncTerritory
): SyncRow[] {
  const cells: Record<SyncField, readonly [SyncCell, SyncCell]> = {
    name: [cell(territory.name), cell(record.name)],
    shortName: [cell(territory.shortName), cell(record.shortName)],
    nameEn: [cell(territory.nameEn), cell(record.nameEn)],
    shortNameEn: [cell(territory.shortNameEn), cell(record.shortNameEn)],
    rank: [cell(territory.rank), cell(record.kind)],
    existsFrom: [cell(territory.existsFrom), cell(record.existsFrom)],
    existsTo: [cell(territory.existsTo), cell(record.existsTo)],
    suzerain: [mapSuzerain(territory, territories), cmsSuzerain(record.suzerain, territories)],
    colour: [cell(territory.colour), cell(record.colour)],
    wikidata: [cell(territory.wikidata), cell(record.wikidata)],
    cmsId: [cell(territory.cmsId), cell(record.id)],
  }
  return SYNC_FIELDS.map((field) => {
    const [map, cms] = cells[field]
    return { field, map, cms, same: map.value === cms.value && map.first === null }
  })
}

/**
 * What the picks write, side by side: the value picked goes to the other side, and nothing goes where it already is — so
 * a second synchronisation writes nothing. The record's number is the base's own: it goes to the map, never back.
 * @param rows - the rows, `syncRows`'
 * @param picks - the side picked for each field
 * @returns what to write on the map and in the CMS
 * @throws {Error} when a value the other side cannot name yet is picked ({@link SyncFirst}): writing it would empty the
 *   suzerain there without a word
 */
export function syncWrites(rows: readonly SyncRow[], picks: SyncPicks): SyncWrites {
  const writes: { map: SyncValues; cms: SyncValues } = { map: {}, cms: {} }
  for (const { field, same, ...sides } of rows) {
    const side = picks[field]
    if (side === undefined || same || (field === 'cmsId' && side === 'map')) continue
    const { value, first } = sides[side]
    if (first !== null) throw new Error(`the ${side}'s ${field} cannot be written yet: ${first}`)
    writes[side === 'map' ? 'cms' : 'map'][field] = value
  }
  return writes
}
