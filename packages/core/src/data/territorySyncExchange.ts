/**
 * What the Cartographer and the CMS say to each other to synchronise a territory (CARTO-794): the record as the CMS holds
 * it in the map's year, and what is to be written on it. One contract, read by the CMS's route, the Cartographer's dev
 * server and its page.
 */

import { z } from 'zod/mini'

import type { SyncField, SyncTerritory, SyncValues } from './territorySync'
import type { YearTerritory } from './yearFormat'

/** What lies above a record on a map: its suzerain's number, no one, or a suzerain the map ties to no record. */
export type MapAbove = number | 'sovereign' | 'unknown'

/** A record of the map's chain and what lies above it. */
export interface MapLink {
  /** The record's number. */
  readonly territory: number
  /** What lies above it. */
  readonly above: MapAbove
}

/** What the CMS is asked to write on a record. */
export interface SyncRequest {
  /** The map's year: the suzerain is written for it. */
  readonly year: number
  /** The map's name, kept with a suzerain it proposes. */
  readonly map: string
  /** The values, by field; `null` empties one. A suzerain is a record's number, or « sovereign ». */
  readonly values: SyncValues
  /**
   * The map's chain above the suzerain, the highest first. The CMS holds a record under a suzerain only when that one
   * has a place in the year itself; those that have none get the map's, proposed.
   */
  readonly above: readonly MapLink[]
}

const number = z.int().check(z.gte(1))
const year = z.int().check(z.refine((given) => given !== 0))
const text = z.nullable(z.string())

/** What each field may be given: a suzerain sent as a text would otherwise be read as « sovereign ». */
const values: z.ZodMiniType<SyncValues> = z.strictObject({
  name: z.exactOptional(text),
  shortName: z.exactOptional(text),
  nameEn: z.exactOptional(text),
  shortNameEn: z.exactOptional(text),
  rank: z.exactOptional(text),
  existsFrom: z.exactOptional(z.nullable(year)),
  existsTo: z.exactOptional(z.nullable(year)),
  suzerain: z.exactOptional(z.union([number, z.literal('sovereign')])),
  colour: z.exactOptional(text),
  wikidata: z.exactOptional(text),
  cmsId: z.exactOptional(number),
} satisfies Record<SyncField, unknown>)

/** {@link SyncRequest}. */
export const syncRequestSchema: z.ZodMiniType<SyncRequest> = z.strictObject({
  year,
  map: z.string().check(z.minLength(1)),
  values,
  above: z.array(
    z.strictObject({
      territory: number,
      above: z.union([number, z.literal('sovereign'), z.literal('unknown')]),
    })
  ),
})

/** {@link SyncTerritory}, as the CMS's route answers it. */
export const syncTerritorySchema: z.ZodMiniType<SyncTerritory> = z.strictObject({
  id: number,
  name: z.string().check(z.minLength(1)),
  wikidata: z.nullable(z.string()),
  kind: z.exactOptional(z.string().check(z.minLength(1))),
  existsFrom: z.exactOptional(z.nullable(z.int())),
  existsTo: z.exactOptional(z.nullable(z.int())),
  shortName: z.nullable(z.string()),
  nameEn: z.nullable(z.string()),
  shortNameEn: z.nullable(z.string()),
  colour: z.nullable(z.string()),
  suzerain: z.nullable(z.union([number, z.literal('sovereign')])),
  suzerainName: z.nullable(z.string()),
})

/** Every record, as the CMS's route answers them for a whole map (CARTO-842). */
export const syncTerritoryListSchema: z.ZodMiniType<SyncTerritory[]> = z.array(syncTerritorySchema)

/**
 * The map's chain above a territory, the highest record first — as far as its territories are tied to the CMS.
 * @param territory - the territory
 * @param territories - the map's territories
 * @returns one link a tied suzerain
 */
export function mapLinksAbove(
  territory: YearTerritory,
  territories: readonly YearTerritory[]
): MapLink[] {
  const byId = new Map(territories.map((one) => [one.id, one]))
  const links: MapLink[] = []
  const seen = new Set([territory.id])
  let suzerain = territory.suzerain === null ? undefined : byId.get(territory.suzerain)
  while (suzerain?.cmsId !== undefined && !seen.has(suzerain.id)) {
    seen.add(suzerain.id)
    const higher = suzerain.suzerain === null ? null : byId.get(suzerain.suzerain)
    links.unshift({
      territory: suzerain.cmsId,
      above: higher === null ? 'sovereign' : (higher?.cmsId ?? 'unknown'),
    })
    suzerain = higher ?? undefined
  }
  return links
}

/**
 * An optional name of the territory once synchronised, absent when it has none: the format never holds an empty one.
 * @param field - the name's field
 * @param picked - the value picked, `null` to empty it, `undefined` when not picked
 * @param held - what the territory held
 * @returns the field, or nothing
 */
function given(
  field: 'shortName' | 'nameEn' | 'shortNameEn',
  picked: SyncValues[SyncField],
  held: string | undefined
): Partial<YearTerritory> {
  const kept = picked === undefined ? held : picked
  return typeof kept === 'string' ? { [field]: kept } : {}
}

/**
 * The territory with the values picked in the CMS written on it, and tied to its record: a territory that carries no number
 * yet takes the record's, for that number is how the two find each other again.
 * @param territory - the territory
 * @param territories - the map's territories, for the suzerain to be named by its id
 * @param values - what to write on the map, `syncWrites`'
 * @param record - the record's number
 * @returns the territory, a new object
 */
export function syncedTerritory(
  territory: YearTerritory,
  territories: readonly YearTerritory[],
  values: SyncValues,
  record: number
): YearTerritory {
  const { suzerain, shortName, nameEn, shortNameEn, name, cmsId: picked, ...plain } = values
  const { shortName: heldFr, nameEn: heldName, shortNameEn: heldEn, ...rest } = territory
  return {
    ...rest,
    ...(plain as Partial<YearTerritory>),
    ...(typeof name === 'string' ? { name } : {}),
    ...given('shortName', shortName, heldFr),
    ...given('nameEn', nameEn, heldName),
    ...given('shortNameEn', shortNameEn, heldEn),
    ...(suzerain === undefined
      ? {}
      : { suzerain: territories.find((one) => one.cmsId === suzerain)?.id ?? null }),
    cmsId: typeof picked === 'number' ? picked : (territory.cmsId ?? record),
  }
}
