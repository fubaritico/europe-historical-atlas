import { EMPTY_DRAFT, RANKS, readDraft, withName, withRank } from './territoryDraft'

import type { ContentTerritory } from '@europe-historical-atlas/core/data/contentFormat'
import type { YearTerritory } from '@europe-historical-atlas/core/data/yearFormat'
import type { CopiedTerritory } from '@europe-historical-atlas/core/editor/clipboard'

/**
 * « Importer des territoires » (CARTO-736, the dev, 2026-12-15 and 16): the records of the CMS laid out as their chains of
 * vassalage at the map's year, each vassal under its suzerain, for the author to tick the ones the map takes in — by
 * the research's rules of a chain (REPO-765, `core/content/territorySuzerains`): a homage says a dependence, an
 * effective subjection reinforces it, an independent record is at the top, a contested one shows both readings. The
 * chains are reproduced: ticking a vassal ticks its suzerains up to one the map holds, unticking a suzerain unticks its
 * vassals, and each territory enters under its suzerain. Nothing is drawn: an imported territory has no outline.
 *
 * Pure — the dialogue renders it and the store pastes what it gives (`pasteTerritories`, one undoable step).
 */

/** One of the suzerains a contested record is divided between. */
export interface ImportReading {
  /** The suzerain's record number. */
  readonly id: number
  /** Its name, or `null` when the export does not list it. */
  readonly name: string | null
}

/** One line of the list. */
export interface ImportRow {
  /** The CMS's record. */
  readonly territory: ContentTerritory
  /** How deep in its chain: 0 for a record that answers to no one the CMS knows at the year. */
  readonly depth: number
  /** The record it answers to at the year, `null` for none — or for two, when the sources divide. */
  readonly suzerain: number | null
  /** Whether the sources put it under two suzerains that year: it is listed at the top, under neither. */
  readonly contested: boolean
  /**
   * The suzerains the sources divide it between, when contested — both readings shown; empty otherwise. A suzerain the
   * export does not list has no name (`null`): the row shows its number (said once at the load, `loaders/cityLoad`).
   */
  readonly readings: readonly ImportReading[]
  /** The territory of the map that is it already — tied to it, else by its Wikidata id, else by its name — or `null`. */
  readonly inMap: string | null
}

/**
 * The territory of the map that is this record, if any: tied to it (CARTO-450), else bearing its Wikidata id, else
 * its name.
 * @param record - the CMS's record
 * @param territories - the map's territories
 * @returns the territory's id, or `null`
 */
function territoryOf(
  record: ContentTerritory,
  territories: readonly YearTerritory[]
): string | null {
  const tied = territories.find((territory) => territory.cmsId === record.id)
  if (tied !== undefined) return tied.id
  const sameItem =
    record.wikidata === null
      ? undefined
      : territories.find((territory) => territory.wikidata === record.wikidata)
  // The same name: a paste would refuse it (two territories cannot share a name), so it is the map's already.
  return (sameItem ?? territories.find((territory) => territory.name === record.name))?.id ?? null
}

/**
 * A contested record's reading as its suzerain: its number and its name. A suzerain the export does not list among
 * its records (a defect of the export, which writes every title's record) keeps its number and no name — never
 * a name that would pass for read.
 * @param known - the records, by number
 * @param id - the suzerain's number
 * @returns the reading
 */
function readingOf(known: ReadonlyMap<number, ContentTerritory>, id: number): ImportReading {
  return { id, name: known.get(id)?.name ?? null }
}

/**
 * The records of the CMS as their chains at the map's year: each suzerain followed by its vassals, by name.
 * @param records - every record of the CMS
 * @param suzerains - by record, the records it answers to at the year (`core/content/territorySuzerains`)
 * @param territories - the map's territories
 * @returns the rows, a suzerain always before its vassals
 */
export function importRows(
  records: readonly ContentTerritory[],
  suzerains: ReadonlyMap<number, readonly number[]>,
  territories: readonly YearTerritory[]
): ImportRow[] {
  const known = new Map(records.map((record) => [record.id, record]))
  const above = (id: number): number | null => {
    const all = suzerains.get(id) ?? []
    return all.length === 1 && known.has(all[0] ?? NaN) ? (all[0] ?? null) : null
  }
  const vassals = new Map<number | null, ContentTerritory[]>()
  for (const record of records) {
    const key = above(record.id)
    vassals.set(key, [...(vassals.get(key) ?? []), record])
  }
  for (const list of vassals.values()) list.sort((a, b) => a.name.localeCompare(b.name, 'fr'))
  const rows: ImportRow[] = []
  const placed = new Set<number>()
  const place = (record: ContentTerritory, depth: number): void => {
    if (placed.has(record.id)) return
    placed.add(record.id)
    const all = suzerains.get(record.id) ?? []
    rows.push({
      territory: record,
      depth,
      suzerain: depth === 0 ? null : above(record.id),
      contested: all.length > 1,
      readings: all.length > 1 ? all.map((id) => readingOf(known, id)) : [],
      inMap: territoryOf(record, territories),
    })
    for (const vassal of vassals.get(record.id) ?? []) place(vassal, depth + 1)
  }
  for (const root of vassals.get(null) ?? []) place(root, 0)
  // A loop of the links (A under B, B under A) has no top: its records are listed at the top, said nowhere else.
  for (const record of [...records].sort((a, b) => a.name.localeCompare(b.name, 'fr')))
    place(record, 0)
  return rows
}

/**
 * The ids of a row's chain above it — itself, then each suzerain in turn — up to a row the map already holds, or past it.
 * @param byId - the rows by record number
 * @param id - the row to start from
 * @param stopAtMap - whether to stop at a suzerain the map holds (a tick), or climb to the top (a search)
 * @returns the record numbers, the row's first
 */
function chainAbove(
  byId: ReadonlyMap<number, ImportRow>,
  id: number,
  stopAtMap: boolean
): number[] {
  const out: number[] = []
  for (let up = byId.get(id); up !== undefined; up = byId.get(up.suzerain ?? NaN)) {
    if (stopAtMap && up.inMap !== null) break
    out.push(up.territory.id)
  }
  return out
}

/**
 * The ids of the rows under one in the list: its vassals, theirs, and so on — the rows after it that are deeper.
 * @param rows - the rows, as {@link importRows} gives them
 * @param index - the row's place in them
 * @returns the record numbers below it
 */
function chainBelow(rows: readonly ImportRow[], index: number): number[] {
  const depth = rows[index]?.depth ?? 0
  const out: number[] = []
  for (const row of rows.slice(index + 1)) {
    if (row.depth <= depth) break
    out.push(row.territory.id)
  }
  return out
}

/**
 * Whether a record's name, or one of its names in other languages, holds the words.
 * @param record - the record
 * @param words - the words, lower case
 * @returns `true` when one name holds them
 */
function named(record: ContentTerritory, words: string): boolean {
  const names = [record.name, ...(record.names ?? []).map(({ form }) => form)]
  return names.some((name) => name.toLocaleLowerCase('fr').includes(words))
}

/**
 * The rows a search keeps: the records whose name holds the words, with their suzerains above and their vassals
 * below, so a chain is never shown cut.
 * @param rows - the rows, as {@link importRows} gives them
 * @param query - what the author typed; blank keeps every row
 * @returns the rows kept, in their order
 */
export function rowsMatching(rows: readonly ImportRow[], query: string): ImportRow[] {
  const words = query.trim().toLocaleLowerCase('fr')
  if (words === '') return [...rows]
  const byId = new Map(rows.map((row) => [row.territory.id, row]))
  const keep = new Set<number>()
  rows.forEach((row, index) => {
    if (!named(row.territory, words)) return
    for (const id of [...chainAbove(byId, row.territory.id, false), ...chainBelow(rows, index)])
      keep.add(id)
  })
  return rows.filter((row) => keep.has(row.territory.id))
}

/** A row's box: ticked with all it holds below, not ticked, or ticked with only part of what it holds below. */
export type TickState = 'checked' | 'unchecked' | 'mixed'

/**
 * The records a dialogue opens with ticked: every one the map does not hold yet (the dev, 2026-12-17: everything
 * ticked by default, the author unticks what the map does not take).
 * @param rows - every row ({@link importRows})
 * @returns their numbers
 */
export function initiallyTicked(rows: readonly ImportRow[]): Set<number> {
  return new Set(
    rows.filter(({ inMap }) => inMap === null).map(({ territory: record }) => record.id)
  )
}

/**
 * A row's box: checked when it and every vassal below it are ticked (or already in the map), unchecked when it is not,
 * mixed when it is but some vassal below is not. Reads only the row and the vassals right under it — the rows keep a
 * suzerain's descent together, so the whole list's states cost the size of the descents, never the list squared.
 * @param ticked - the records ticked
 * @param rows - every row ({@link importRows})
 * @param index - the row's place in them
 * @returns its state
 */
export function tickState(
  ticked: ReadonlySet<number>,
  rows: readonly ImportRow[],
  index: number
): TickState {
  const row = rows[index]
  if (row === undefined) return 'unchecked'
  const isIn = (one: ImportRow): boolean => one.inMap !== null || ticked.has(one.territory.id)
  if (!isIn(row)) return 'unchecked'
  for (let below = index + 1; below < rows.length; below++) {
    const vassal = rows[below]
    if (vassal === undefined || vassal.depth <= row.depth) break
    if (!isIn(vassal)) return 'mixed'
  }
  return 'checked'
}

/**
 * The records of the CMS present at the map's year (`core/content/territoriesOfYear`): what the dialogue lists, so a
 * map of 1400 is not offered the peoples of 500.
 * @param records - every record of the CMS
 * @param present - the numbers of those present at the year
 * @returns the records present, in their order
 */
export function ofYear(
  records: readonly ContentTerritory[],
  present: ReadonlySet<number>
): ContentTerritory[] {
  return records.filter(({ id }) => present.has(id))
}

/**
 * Click a record's box: checked, it is unticked with every vassal below it; unchecked or mixed, it is ticked with
 * every vassal below it and its suzerains above, up to one the map already holds — a vassal never enters without its
 * suzerain.
 * @param ticked - the records ticked
 * @param rows - every row ({@link importRows}), for the chains
 * @param id - the record clicked
 * @returns the records ticked after the click
 */
export function toggleTicked(
  ticked: ReadonlySet<number>,
  rows: readonly ImportRow[],
  id: number
): Set<number> {
  const out = new Set(ticked)
  const index = rows.findIndex((row) => row.territory.id === id)
  const below = chainBelow(rows, index)
  if (tickState(ticked, rows, index) === 'checked') {
    out.delete(id)
    for (const vassal of below) out.delete(vassal)
    return out
  }
  const byId = new Map(rows.map((row) => [row.territory.id, row]))
  for (const up of chainAbove(byId, id, true)) out.add(up)
  for (const vassal of below) out.add(vassal)
  return out
}

/**
 * The territory a record becomes, read by the territory form's own rules: its name, an id the map does not hold, its kind
 * as its rank when the form offers it as one (a city, an abbey, an office is no territory's rank), its Wikidata id, its tie
 * to the CMS, an automatic colour.
 * @param record - the CMS's record
 * @param taken - the ids already taken, in the map and by the territories imported before it
 * @returns the territory, sovereign
 * @throws {Error} when the form refuses it — a name the export's schema already requires, so a defect
 */
function territoryFor(record: ContentTerritory, taken: ReadonlySet<string>): YearTerritory {
  const blank = {
    ...EMPTY_DRAFT,
    wikidata: record.wikidata ?? '',
    cmsId: String(record.id),
  }
  const rank = record.kind !== undefined && RANKS.includes(record.kind) ? record.kind : null
  const reading = readDraft(withRank(withName(blank, record.name, taken), rank), taken)
  if (!reading.ok)
    throw new Error(
      `[Cartographer] the CMS's territory ${String(record.id)} « ${record.name} » cannot be a territory: ${JSON.stringify(reading.errors)}`
    )
  return reading.territory
}

/**
 * The territories of the map that rows stand for, by record number: what a vassal imported is seated under.
 * @param rows - every row ({@link importRows})
 * @param territories - the map's territories
 * @returns each held record's territory id and name
 */
function heldTerritories(
  rows: readonly ImportRow[],
  territories: readonly YearTerritory[]
): Map<number, { id: string; name: string }> {
  const byId = new Map(territories.map((territory) => [territory.id, territory]))
  const out = new Map<number, { id: string; name: string }>()
  for (const { territory: record, inMap } of rows) {
    const territory = inMap === null ? undefined : byId.get(inMap)
    if (territory !== undefined) out.set(record.id, { id: territory.id, name: territory.name })
  }
  return out
}

/**
 * The territories the ticked records become, as a paste takes them: in the rows' order, so a suzerain is in the map
 * before its vassal is seated under it by its name — the chains reproduced. Nothing is drawn: no outline.
 * @param ticked - the records ticked
 * @param rows - every row ({@link importRows})
 * @param territories - the map's territories
 * @returns the territories to paste
 * @throws {Error} as {@link territoryFor} does
 */
export function importedTerritories(
  ticked: ReadonlySet<number>,
  rows: readonly ImportRow[],
  territories: readonly YearTerritory[]
): CopiedTerritory[] {
  const taken = new Set(territories.map(({ id }) => id))
  const nameOf = heldTerritories(rows, territories)
  const out: CopiedTerritory[] = []
  for (const row of rows.filter(
    ({ territory: record, inMap }) => ticked.has(record.id) && inMap === null
  )) {
    const suzerain = nameOf.get(row.suzerain ?? NaN)
    const territory: YearTerritory = {
      ...territoryFor(row.territory, taken),
      suzerain: suzerain?.id ?? null,
    }
    taken.add(territory.id)
    nameOf.set(row.territory.id, { id: territory.id, name: territory.name })
    out.push({ territory, suzerainName: suzerain?.name ?? null, rings: [] })
  }
  return out
}
