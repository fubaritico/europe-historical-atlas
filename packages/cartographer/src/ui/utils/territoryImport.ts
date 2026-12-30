import { EMPTY_DRAFT, RANKS, readDraft, withName, withRank } from './polityDraft'

import type { ContentTerritory } from '@europe-historical-atlas/core/data/contentFormat'
import type { YearPolity } from '@europe-historical-atlas/core/data/yearFormat'
import type { CopiedPolity } from '@europe-historical-atlas/core/editor/clipboard'

/**
 * « Importer des territoires » (CARTO-736, the dev, 2026-12-15 and 16): the territories of the CMS laid out as their chains of
 * vassalage at the map's year, each vassal under its suzerain, for the author to tick the ones the map takes in — by
 * the research's rules of a chain (REPO-765, `core/content/territorySuzerains`): a homage says a dependence, an
 * effective subjection reinforces it, an independent territory is at the top, a contested one shows both readings. The
 * chains are reproduced: ticking a vassal ticks its suzerains up to one the map holds, unticking a suzerain unticks its
 * vassals, and each polity enters under its suzerain. Nothing is drawn: an imported polity has no outline.
 *
 * Pure — the dialogue renders it and the store pastes what it gives (`pastePolities`, one undoable step).
 */

/** One of the suzerains a contested territory is divided between. */
export interface ImportReading {
  /** The suzerain's territory number. */
  readonly id: number
  /** Its name, or `null` when the export does not list it. */
  readonly name: string | null
}

/** One line of the list. */
export interface ImportRow {
  /** The CMS's territory. */
  readonly territory: ContentTerritory
  /** How deep in its chain: 0 for a territory that answers to no one the CMS knows at the year. */
  readonly depth: number
  /** The territory it answers to at the year, `null` for none — or for two, when the sources divide. */
  readonly suzerain: number | null
  /** Whether the sources put it under two suzerains that year: it is listed at the top, under neither. */
  readonly contested: boolean
  /**
   * The suzerains the sources divide it between, when contested — both readings shown; empty otherwise. A suzerain the
   * export does not list has no name (`null`): the row shows its number (said once at the load, `loaders/cityLoad`).
   */
  readonly readings: readonly ImportReading[]
  /** The polity of the map that is it already — tied to it, else by its Wikidata id, else by its name — or `null`. */
  readonly inMap: string | null
}

/**
 * The polity of the map that is this territory, if any: tied to it (CARTO-450), else bearing its Wikidata id, else
 * its name.
 * @param territory - the CMS's territory
 * @param polities - the map's polities
 * @returns the polity's id, or `null`
 */
function polityOf(territory: ContentTerritory, polities: readonly YearPolity[]): string | null {
  const tied = polities.find((polity) => polity.territory === territory.id)
  if (tied !== undefined) return tied.id
  const sameItem =
    territory.wikidata === null
      ? undefined
      : polities.find((polity) => polity.wikidata === territory.wikidata)
  // The same name: a paste would refuse it (two polities cannot share a name), so it is the map's already.
  return (sameItem ?? polities.find((polity) => polity.name === territory.name))?.id ?? null
}

/**
 * A contested territory's reading as its suzerain: its number and its name. A suzerain the export does not list among
 * its territories (a defect of the export, which writes every title's territory) keeps its number and no name — never
 * a name that would pass for read.
 * @param known - the territories, by number
 * @param id - the suzerain's number
 * @returns the reading
 */
function readingOf(known: ReadonlyMap<number, ContentTerritory>, id: number): ImportReading {
  return { id, name: known.get(id)?.name ?? null }
}

/**
 * The territories of the CMS as their chains at the map's year: each suzerain followed by its vassals, by name.
 * @param territories - every territory of the CMS
 * @param suzerains - by territory, the territories it answers to at the year (`core/content/territorySuzerains`)
 * @param polities - the map's polities
 * @returns the rows, a suzerain always before its vassals
 */
export function importRows(
  territories: readonly ContentTerritory[],
  suzerains: ReadonlyMap<number, readonly number[]>,
  polities: readonly YearPolity[]
): ImportRow[] {
  const known = new Map(territories.map((territory) => [territory.id, territory]))
  const above = (id: number): number | null => {
    const all = suzerains.get(id) ?? []
    return all.length === 1 && known.has(all[0] ?? NaN) ? (all[0] ?? null) : null
  }
  const vassals = new Map<number | null, ContentTerritory[]>()
  for (const territory of territories) {
    const key = above(territory.id)
    vassals.set(key, [...(vassals.get(key) ?? []), territory])
  }
  for (const list of vassals.values()) list.sort((a, b) => a.name.localeCompare(b.name, 'fr'))
  const rows: ImportRow[] = []
  const placed = new Set<number>()
  const place = (territory: ContentTerritory, depth: number): void => {
    if (placed.has(territory.id)) return
    placed.add(territory.id)
    const all = suzerains.get(territory.id) ?? []
    rows.push({
      territory,
      depth,
      suzerain: depth === 0 ? null : above(territory.id),
      contested: all.length > 1,
      readings: all.length > 1 ? all.map((id) => readingOf(known, id)) : [],
      inMap: polityOf(territory, polities),
    })
    for (const vassal of vassals.get(territory.id) ?? []) place(vassal, depth + 1)
  }
  for (const root of vassals.get(null) ?? []) place(root, 0)
  // A loop of the links (A under B, B under A) has no top: its territories are listed at the top, said nowhere else.
  for (const territory of [...territories].sort((a, b) => a.name.localeCompare(b.name, 'fr')))
    place(territory, 0)
  return rows
}

/**
 * The ids of a row's chain above it — itself, then each suzerain in turn — up to a row the map already holds, or past it.
 * @param byId - the rows by territory number
 * @param id - the row to start from
 * @param stopAtMap - whether to stop at a suzerain the map holds (a tick), or climb to the top (a search)
 * @returns the territory numbers, the row's first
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
 * @returns the territory numbers below it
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
 * Whether a territory's name, or one of its names in other languages, holds the words.
 * @param territory - the territory
 * @param words - the words, lower case
 * @returns `true` when one name holds them
 */
function named(territory: ContentTerritory, words: string): boolean {
  const names = [territory.name, ...(territory.names ?? []).map(({ form }) => form)]
  return names.some((name) => name.toLocaleLowerCase('fr').includes(words))
}

/**
 * The rows a search keeps: the territories whose name holds the words, with their suzerains above and their vassals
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
 * The territories a dialogue opens with ticked: every one the map does not hold yet (the dev, 2026-12-17: everything
 * ticked by default, the author unticks what the map does not take).
 * @param rows - every row ({@link importRows})
 * @returns their numbers
 */
export function initiallyTicked(rows: readonly ImportRow[]): Set<number> {
  return new Set(rows.filter(({ inMap }) => inMap === null).map(({ territory }) => territory.id))
}

/**
 * A row's box: checked when it and every vassal below it are ticked (or already in the map), unchecked when it is not,
 * mixed when it is but some vassal below is not. Reads only the row and the vassals right under it — the rows keep a
 * suzerain's descent together, so the whole list's states cost the size of the descents, never the list squared.
 * @param ticked - the territories ticked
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
 * The territories of the CMS present at the map's year (`core/content/territoriesOfYear`): what the dialogue lists, so a
 * map of 1400 is not offered the peoples of 500.
 * @param territories - every territory of the CMS
 * @param present - the numbers of those present at the year
 * @returns the territories present, in their order
 */
export function ofYear(
  territories: readonly ContentTerritory[],
  present: ReadonlySet<number>
): ContentTerritory[] {
  return territories.filter(({ id }) => present.has(id))
}

/**
 * Click a territory's box: checked, it is unticked with every vassal below it; unchecked or mixed, it is ticked with
 * every vassal below it and its suzerains above, up to one the map already holds — a vassal never enters without its
 * suzerain.
 * @param ticked - the territories ticked
 * @param rows - every row ({@link importRows}), for the chains
 * @param id - the territory clicked
 * @returns the territories ticked after the click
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
 * The polity a territory becomes, read by the polity form's own rules: its name, an id the map does not hold, its kind
 * as its rank when the form offers it as one (a city, an abbey, an office is no polity's rank), its Wikidata id, its tie
 * to the CMS, an automatic colour.
 * @param territory - the CMS's territory
 * @param taken - the ids already taken, in the map and by the polities imported before it
 * @returns the polity, sovereign
 * @throws {Error} when the form refuses it — a name the export's schema already requires, so a defect
 */
function polityFor(territory: ContentTerritory, taken: ReadonlySet<string>): YearPolity {
  const blank = {
    ...EMPTY_DRAFT,
    wikidata: territory.wikidata ?? '',
    territory: String(territory.id),
  }
  const rank =
    territory.kind !== undefined && RANKS.includes(territory.kind) ? territory.kind : null
  const reading = readDraft(withRank(withName(blank, territory.name, taken), rank), taken)
  if (!reading.ok)
    throw new Error(
      `[Cartographer] the CMS's territory ${String(territory.id)} « ${territory.name} » cannot be a polity: ${JSON.stringify(reading.errors)}`
    )
  return reading.polity
}

/**
 * The polities of the map that rows stand for, by territory number: what a vassal imported is seated under.
 * @param rows - every row ({@link importRows})
 * @param polities - the map's polities
 * @returns each held territory's polity id and name
 */
function heldPolities(
  rows: readonly ImportRow[],
  polities: readonly YearPolity[]
): Map<number, { id: string; name: string }> {
  const byId = new Map(polities.map((polity) => [polity.id, polity]))
  const out = new Map<number, { id: string; name: string }>()
  for (const { territory, inMap } of rows) {
    const polity = inMap === null ? undefined : byId.get(inMap)
    if (polity !== undefined) out.set(territory.id, { id: polity.id, name: polity.name })
  }
  return out
}

/**
 * The polities the ticked territories become, as a paste takes them: in the rows' order, so a suzerain is in the map
 * before its vassal is seated under it by its name — the chains reproduced. Nothing is drawn: no outline.
 * @param ticked - the territories ticked
 * @param rows - every row ({@link importRows})
 * @param polities - the map's polities
 * @returns the polities to paste
 * @throws {Error} as {@link polityFor} does
 */
export function importedPolities(
  ticked: ReadonlySet<number>,
  rows: readonly ImportRow[],
  polities: readonly YearPolity[]
): CopiedPolity[] {
  const taken = new Set(polities.map(({ id }) => id))
  const nameOf = heldPolities(rows, polities)
  const out: CopiedPolity[] = []
  for (const row of rows.filter(
    ({ territory, inMap }) => ticked.has(territory.id) && inMap === null
  )) {
    const suzerain = nameOf.get(row.suzerain ?? NaN)
    const polity: YearPolity = {
      ...polityFor(row.territory, taken),
      suzerain: suzerain?.id ?? null,
    }
    taken.add(polity.id)
    nameOf.set(row.territory.id, { id: polity.id, name: polity.name })
    out.push({ polity, suzerainName: suzerain?.name ?? null, rings: [] })
  }
  return out
}
