import { APIError } from 'payload'

import { formIn } from '@europe-historical-atlas/core/data/periodName'
import {
  authorityElementIndex,
  colourInForce,
  elementsInForce,
} from '@europe-historical-atlas/core/data/territoryChain'

import { authorityElementsOfBase } from '../authorityElements/authorityElementsOfBase'
import { colourOf } from '../fields/authorityElementOf'
import { FOLLOWED_NATURE } from '../fields/linkNature'
import { nameForms, shortNameForms } from '../fields/nameForms'
import { relationId } from '../fields/relationId'

import type { Territory } from '../payload-types'
import type { AuthorityElement } from '@europe-historical-atlas/core/data/territoryChain'
import type { SyncTerritory, SyncValues } from '@europe-historical-atlas/core/data/territorySync'
import type {
  MapAbove,
  SyncRequest,
} from '@europe-historical-atlas/core/data/territorySyncExchange'
import type { PayloadRequest } from 'payload'

/**
 * A territory synchronised with a map of the Cartographer (CARTO-794): read as it stands in the map's year, and written
 * with the values the author picked. **Nothing the author picks is refused here** (the dev, 2026-12-23): the CMS's own
 * rules answer in their words.
 *
 * **A suzerain drawn on a map is entered « proposé, à vérifier »**, with the map's name, for the map's year.
 */

/** What the reads and the writes need of Payload's request. */
export type SyncBase = Pick<PayloadRequest, 'payload'> & Partial<PayloadRequest>

/**
 * The elements a territory's chain follows in a year — two or more where the readings divide.
 * @param req - the request
 * @param territory - the territory
 * @param year - the year
 * @returns the elements
 */
async function elementsAt(
  req: SyncBase,
  territory: number,
  year: number
): Promise<AuthorityElement[]> {
  const index = authorityElementIndex(await authorityElementsOfBase(req, territory))
  return elementsInForce(index, territory, year)
}

/**
 * A territory's record, its name in French.
 * @param req - the request
 * @param id - its number
 * @returns the record
 */
function recordAt(req: SyncBase, id: number) {
  return req.payload.findByID({ collection: 'territories', id, depth: 0, locale: 'fr', req })
}

/**
 * What a territory's record says of it, whatever the year.
 * @param doc - its record, its name in French
 * @returns the fields
 */
function recordFields(doc: Territory) {
  return {
    id: doc.id,
    name: doc.name,
    wikidata: doc.wikidata ?? null,
    kind: doc.kind,
    existsFrom: doc.existsFrom?.year ?? null,
    existsTo: doc.existsTo?.year ?? null,
    shortName: doc.shortName ?? null,
    nameEn: formIn(nameForms(doc.otherNames), 'en'),
    shortNameEn: formIn(shortNameForms(null, doc.otherNames), 'en'),
  }
}

/**
 * A territory as the dialogue compares it with the map.
 * @param doc - its record, its name in French
 * @param inForce - its elements in force in the map's year
 * @param suzerainName - names the suzerain, from its number
 * @returns the territory: its suzerain « sovereign » when an element says so, `null` when the CMS does not know
 */
function syncTerritoryOf(
  doc: Territory,
  inForce: readonly AuthorityElement[],
  suzerainName: (id: number) => string | null
): SyncTerritory {
  const [element] = inForce
  const under = element?.answersTo === 'suzerain' ? element.suzerain : null
  return {
    ...recordFields(doc),
    // What it wears that year: the element's colour, else its own (CMS-832)
    colour: colourInForce(inForce, colourOf(doc.colour).colour ?? null),
    suzerain: element?.answersTo === 'sovereign' ? 'sovereign' : under,
    suzerainName: under === null ? null : suzerainName(under),
  }
}

/**
 * A territory as it stands in a map's year.
 * @param req - the request
 * @param id - its number
 * @param year - the map's year
 * @returns the territory
 */
export async function readSyncTerritory(
  req: SyncBase,
  id: number,
  year: number
): Promise<SyncTerritory> {
  const doc = await recordAt(req, id)
  const inForce = await elementsAt(req, id, year)
  const under = inForce[0]?.answersTo === 'suzerain' ? inForce[0].suzerain : null
  const name = under === null ? null : (await recordAt(req, under)).name
  return syncTerritoryOf(doc, inForce, () => name)
}

/**
 * Every territory as it stands in a map's year (CARTO-842), in two reads of the base: a whole map is compared at once.
 * @param req - the request
 * @param year - the map's year
 * @returns the territories, the bin left out
 */
export async function readSyncTerritories(req: SyncBase, year: number): Promise<SyncTerritory[]> {
  const { docs } = await req.payload.find({
    collection: 'territories',
    depth: 0,
    pagination: false,
    locale: 'fr',
    req,
  })
  const index = authorityElementIndex(await authorityElementsOfBase(req))
  const names = new Map(docs.map(({ id, name }) => [id, name]))
  return docs.map((doc) =>
    syncTerritoryOf(doc, elementsInForce(index, doc.id, year), (id) => names.get(id) ?? null)
  )
}

/**
 * A year as the form stores a moment: the month and the day of the date it replaces are not its own.
 * @param year - the year, or `null` to empty the moment
 * @returns the moment
 */
function momentOf(year: unknown): Record<string, unknown> {
  return { year, month: null, day: null, circa: false, margin: null }
}

/**
 * The fields of the territory's record the values write — its suzerain is an element of its own, its number the base's,
 * its English names a line of its table ({@link withEnglishNames}), its colour its own or a period's
 * ({@link writeColour}).
 * @param values - the values picked
 * @returns the fields, by the names the collection gives them
 */
export function recordOf(values: SyncValues): Record<string, unknown> {
  const {
    suzerain: _element,
    cmsId: _number,
    nameEn: _line,
    shortNameEn: _short,
    colour: _worn,
    rank,
    existsFrom,
    existsTo,
    ...plain
  } = values
  return {
    ...plain,
    ...(rank === undefined ? {} : { kind: rank }),
    ...(existsFrom === undefined ? {} : { existsFrom: momentOf(existsFrom) }),
    ...(existsTo === undefined ? {} : { existsTo: momentOf(existsTo) }),
  }
}

/** A territory's English names, as the author picked them; one absent is left as it is. */
type EnglishNames = Pick<SyncValues, 'nameEn' | 'shortNameEn'>

/**
 * A territory's names in the other languages, its English ones written on the English line (CARTO-840, CARTO-843) — a
 * line of its own when the record has none yet. An English name emptied is refused by the table's own rule, in its words.
 * @param req - the request
 * @param id - its number
 * @param names - the names picked, `null` to empty one
 * @returns the whole table, the other lines as they were
 * @throws {APIError} when the record has no English name to write the short one beside: said to the author, nothing
 *   written
 */
async function withEnglishNames(req: SyncBase, id: number, names: EnglishNames) {
  const { otherNames } = await recordAt(req, id)
  const lines = otherNames ?? []
  const written = {
    ...(names.nameEn === undefined ? {} : { form: String(names.nameEn ?? '') }),
    ...(names.shortNameEn === undefined
      ? {}
      : { shortForm: names.shortNameEn === null ? null : String(names.shortNameEn) }),
  }
  if (lines.some(({ language }) => language === 'en'))
    return lines.map((line) => (line.language === 'en' ? { ...line, ...written } : line))
  const { form } = written
  if (form === undefined)
    throw new APIError(
      'La fiche n’a pas de nom anglais : synchronisez-le depuis la carte, ou saisissez-le dans le CMS, puis synchronisez le nom court anglais.',
      400
    )
  return [...lines, { language: 'en' as const, ...written, form }]
}

/** Where a suzerain comes from: the map's year and its name. */
type FromMap = Pick<SyncRequest, 'year' | 'map'>

/**
 * What an element says lies above, as the collection stores it, proposed by a map.
 * @param above - what lies above on the map
 * @param map - the map's name
 * @returns the fields
 */
function proposal(above: MapAbove, map: string): Record<string, unknown> {
  return {
    ...(typeof above === 'number'
      ? { answersTo: 'suzerain', suzerain: above }
      : { answersTo: above, suzerain: null }),
    proposed: true,
    proposedBy: map,
  }
}

/** The way back from each write done, in their order: the CMS's server writes in no transaction. */
type WayBack = (() => Promise<unknown>)[]

/**
 * Take back what was written, the last first.
 *
 * **One that cannot be taken back is a `console.error`, and the others are still tried**: the refusal the author is told
 * stays the first one, which says what to correct.
 * @param back - the way back
 */
async function takeBack(back: WayBack): Promise<void> {
  for (const undo of [...back].reverse())
    try {
      await undo()
    } catch (error: unknown) {
      console.error('[CMS] sync refused, and one of its writes could not be taken back', error)
    }
}

/**
 * Enter what a map says lies above a territory.
 * @param req - the request
 * @param territory - the territory
 * @param above - what lies above it
 * @param from - the map
 * @param back - the way back, this write added
 * @param stretch - what the element it replaces leaves it
 * @param stretch.end - the last year, the map's own unless another reading ran past it
 * @param stretch.colour - the colour worn over it, `null` for the territory's own (CMS-832)
 */
async function enter(
  req: SyncBase,
  territory: number,
  above: MapAbove,
  from: FromMap,
  back: WayBack,
  { end, colour }: { end: number | null; colour: string | null } = { end: from.year, colour: null }
): Promise<void> {
  const { id } = await req.payload.create({
    collection: 'authority-elements',
    data: {
      territory,
      nature: FOLLOWED_NATURE,
      date: { start: { year: from.year }, ...(end === null ? {} : { end: { year: end } }) },
      ...proposal(above, from.map),
      colour,
    } as never,
    req,
  })
  back.push(() => req.payload.delete({ collection: 'authority-elements', id, req }))
}

/**
 * Set an element aside for the map's (CMS-797; the dev, 2026-12-23): one that started before the map's year ends the
 * year before, its citations with it; one that starts that very year has no year left, and goes to the bin whole, where
 * it can be restored. **Neither is rewritten**: a book's citation never comes to stand for what a map says.
 * @param req - the request
 * @param held - the element
 * @param year - the map's year
 * @param back - the way back, this write added
 */
async function setAside(
  req: SyncBase,
  held: AuthorityElement,
  year: number,
  back: WayBack
): Promise<void> {
  const collection = 'authority-elements'
  const { id } = held
  if (held.start.year === year) {
    await req.payload.update({
      collection,
      id,
      data: { deletedAt: new Date().toISOString() },
      depth: 0,
      req,
    })
    back.push(() =>
      req.payload.update({ collection, id, data: { deletedAt: null }, depth: 0, trash: true, req })
    )
    return
  }
  const { date } = await req.payload.findByID({ collection, id, depth: 0, req })
  await req.payload.update({
    collection,
    id,
    data: { date: { ...date, end: momentOf(year - 1) } },
    depth: 0,
    req,
  })
  back.push(() => req.payload.update({ collection, id, data: { date }, depth: 0, req }))
}

/**
 * Put a territory under what the map says, from the map's year on.
 *
 * With nothing known that year, the map's word is entered for that year alone. **Over what is in force already, it takes
 * its place**, to where that one ended: every element in force is set aside, the ones hidden behind it too — an older
 * reading, a homage —, for a reading always passes before a proposal (`elementsInForce`). **The colour worn that year
 * stays** (CMS-832): the author picked the suzerain, not the colour.
 * @param req - the request
 * @param territory - the territory
 * @param above - what lies above it
 * @param from - the map
 * @param back - the way back, its writes added
 */
async function putUnder(
  req: SyncBase,
  territory: number,
  above: MapAbove,
  from: FromMap,
  back: WayBack
): Promise<void> {
  const replaced = await elementsAt(req, territory, from.year)
  const ends = replaced.map(({ end }) => end?.year ?? Infinity)
  const end = Math.max(from.year, ...ends)
  // Each pass takes at least one element out of the year, so it ends
  for (let held = replaced; held.length > 0; held = await elementsAt(req, territory, from.year))
    for (const element of held) await setAside(req, element, from.year, back)
  await enter(req, territory, above, from, back, {
    end: Number.isFinite(end) ? end : null,
    colour: colourInForce(replaced, null),
  })
}

/**
 * Write the colour a map gives a territory in its year (CMS-832). **Its own colour is never replaced where an element is
 * in force**: the maps of the other years wear it. So the colour goes to the element of the map's year — taken off it when
 * it is the territory's own again, or when the map has none — and to the territory itself when it has no colour yet, or
 * when nothing is in force that year.
 * @param req - the request
 * @param id - the territory's number
 * @param year - the map's year
 * @param colour - the colour, `null` for none
 * @param back - the way back, this write added
 * @throws {APIError} when the map has no colour and the period none of its own to take off: only the territory's own is
 *   left, which the other maps wear — said to the author, nothing written
 */
async function writeColour(
  req: SyncBase,
  id: number,
  year: number,
  colour: string | null,
  back: WayBack
): Promise<void> {
  const own = colourOf((await recordAt(req, id)).colour).colour ?? null
  const inForce = await elementsAt(req, id, year)
  const worn = inForce.find((element) => element.colour !== undefined)
  if (colour === null && own !== null && worn === undefined && inForce.length > 0)
    throw new APIError(
      'La carte n’a pas de couleur, et celle du CMS est la couleur par défaut du territoire, que portent aussi les autres cartes : elle n’est pas effacée. Pour l’enlever partout, videz-la sur sa fiche.',
      400
    )
  const element = worn ?? (own === null ? undefined : inForce[0])
  const write = (collection: 'authority-elements' | 'territories', record: number) => {
    const held = collection === 'territories' ? own : (element?.colour ?? null)
    const save = (value: string | null) =>
      req.payload.update({
        collection,
        id: record,
        data: { colour: value },
        locale: 'fr',
        depth: 0,
        req,
      })
    back.push(() => save(held))
    return save(collection === 'territories' || colour !== own ? colour : null)
  }
  await (element === undefined ? write('territories', id) : write('authority-elements', element.id))
}

/**
 * Write what the author picked, each write adding its way back.
 * @param req - the request
 * @param id - the territory's number
 * @param asked - the year, the map, the values and the map's chain above
 * @param back - the way back
 */
async function writePicked(
  req: SyncBase,
  id: number,
  asked: SyncRequest,
  back: WayBack
): Promise<void> {
  const { suzerain, nameEn, shortNameEn, colour } = asked.values
  if (suzerain !== undefined) {
    // The suzerain's own place in the year, from the highest down: an element is refused under a territory that has none
    for (const link of asked.above)
      if ((await elementsAt(req, link.territory, asked.year)).length === 0)
        await enter(req, link.territory, link.above, asked, back)
    await putUnder(req, id, typeof suzerain === 'number' ? suzerain : 'sovereign', asked, back)
  }
  // After the suzerain: the element it entered is the one in force
  if (colour !== undefined)
    await writeColour(req, id, asked.year, colour === null ? null : String(colour), back)
  const data = {
    ...recordOf(asked.values),
    ...(nameEn === undefined && shortNameEn === undefined
      ? {}
      : { otherNames: await withEnglishNames(req, id, asked.values) }),
  }
  if (Object.keys(data).length === 0) return
  await req.payload.update({ collection: 'territories', id, data, locale: 'fr', depth: 0, req })
}

/**
 * Write on a territory what the author picked on the map's side — **all of it, or nothing**: a refusal of the CMS (a
 * loop, a Wikidata item already taken) takes back what was written before it.
 * @param req - the request
 * @param id - the territory's number
 * @param asked - the year, the map, the values and the map's chain above
 * @throws {unknown} what refused, once the rest is taken back
 */
export async function writeSyncTerritory(
  req: SyncBase,
  id: number,
  asked: SyncRequest
): Promise<void> {
  const back: WayBack = []
  try {
    await writePicked(req, id, asked, back)
  } catch (error: unknown) {
    await takeBack(back)
    throw error
  }
}

/**
 * The territory's number a route names.
 * @param params - the route's parameters
 * @returns the number, or `null`
 */
export function territoryOf(params: Record<string, unknown> | undefined): number | null {
  const id = Number(relationId(params?.id))
  return Number.isInteger(id) && id > 0 ? id : null
}
