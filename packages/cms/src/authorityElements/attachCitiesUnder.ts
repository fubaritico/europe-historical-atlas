/**
 * Put cities under the authority of a territory at a year (CMS-777) — the gesture of the territory's page. Each city is
 * its own write, through Payload's Local API, so the sheet's rules and hooks hold: a city with no sheet that year
 * receives one, a sheet under no territory is put under this one, a sheet under another is left as it is and said. A
 * sheet spanning years is put under the territory only when an element covers its start too — the year its own rule
 * checks (`validateUnderAuthority`); otherwise it is left as it is, its start year said. No
 * source line is written: the sources condition nothing (the dev, 2026-12-22).
 */

import { APIError } from 'payload'

import {
  authorityElementIndex,
  elementsInForce,
} from '@europe-historical-atlas/core/data/territoryChain'
import { dateCoversYear } from '@europe-historical-atlas/core/time/dateOverlap'
import { isDateRefusal } from '@europe-historical-atlas/core/time/historicalDate'

import { AttachRefusal } from '../attach/attachHandler'
import { toHistoricalDate } from '../fields/dateReading'
import { relationId } from '../fields/relationId'

import { authorityElementsOfBase } from './authorityElementsOfBase'

import type { AttachPort } from '../attach/attachHandler'
import type { Payload } from 'payload'

/** What became of one city, for the screen. */
export type UnderResult = {
  /** The place, by id. */
  readonly place: number | string
  /** Its name, to say it. */
  readonly name: string
} & (
  | {
      /** A sheet made, a sheet put under the territory, or one already under it. */
      readonly result: 'created' | 'attached' | 'unchanged'
      /** That sheet. */
      readonly sheet: number
    }
  | {
      /** Under another territory: left as it is. */
      readonly result: 'elsewhere'
      /** That territory's name. */
      readonly territory: string
    }
  | {
      /** Its sheet starts before the territory is covered: left as it is. */
      readonly result: 'startNotCovered'
      /** The sheet's start year, that no element of the territory covers. */
      readonly startYear: number
    }
  | {
      /** Several of its sheets cover the year: left as they are, to mend by hand. */
      readonly result: 'severalSheets'
      /** How many. */
      readonly count: number
    }
  | {
      /** The base refused it. */
      readonly result: 'failed'
      /** Why. */
      readonly error: string
    }
)

/** What is done to a city, without its name. */
type Outcome = UnderResult extends infer Each
  ? Each extends UnderResult
    ? Omit<Each, 'place' | 'name'>
    : never
  : never

/**
 * The sheets of a place that cover a year.
 * @param payload - Payload
 * @param place - the place
 * @param year - the year
 * @returns its sheets, their relations as ids
 * @throws when a sheet's date cannot be read — a defect of the base, said for that city
 */
async function sheetsAt(payload: AttachPort, place: number | string, year: number) {
  const { docs } = await payload.find({
    collection: 'place-periods',
    where: { place: { equals: place } },
    depth: 0,
    pagination: false,
  })
  return docs.filter((sheet) => {
    const date = toHistoricalDate(sheet.date)
    if (isDateRefusal(date))
      throw new Error(`[CMS] city sheet ${String(sheet.id)} holds an unreadable date`)
    return dateCoversYear(date, year)
  })
}

/**
 * The territory a sheet is under: its own field, else — a sheet the rechaining (CMS-776) has not reached yet — the
 * territory of its holder's title.
 * @param payload - Payload
 * @param sheet - the sheet, its relations as ids
 * @param sheet.underAuthorityOf - the territory it is under
 * @param sheet.holderTitle - its holder's title
 * @returns the territory, by id, or `null`
 */
async function territoryOf(
  payload: AttachPort,
  sheet: { underAuthorityOf?: unknown; holderTitle?: unknown }
): Promise<number | string | null> {
  const under = relationId(sheet.underAuthorityOf)
  if (under !== null) return under
  const title = relationId(sheet.holderTitle)
  if (title === null) return null
  const { territory } = await payload.findByID({ collection: 'titles', id: title, depth: 0 })
  return relationId(territory)
}

/** The territory, and which years one of its elements covers. */
interface Target {
  /** The territory, by id. */
  readonly territory: number
  /** Whether an element of it is in force in a year. */
  readonly covers: (year: number) => boolean
}

/**
 * Put one city under the territory.
 * @param payload - Payload
 * @param target - the territory and its years
 * @param year - the year
 * @param place - the city's place
 * @returns what was done
 */
async function attachOne(
  payload: AttachPort,
  target: Target,
  year: number,
  place: number | string
): Promise<Outcome> {
  const { territory } = target
  const covering = await sheetsAt(payload, place, year)
  const [sheet] = covering
  if (sheet === undefined) {
    const made = await payload.create({
      collection: 'place-periods',
      data: {
        place: Number(place),
        date: { start: { year } },
        importance: 'city',
        showInAtlas: false,
        underAuthorityOf: territory,
      } as never,
    })
    return { result: 'created', sheet: made.id }
  }
  if (covering.length > 1) return { result: 'severalSheets', count: covering.length }
  const held = await territoryOf(payload, sheet)
  if (held !== null && held !== territory) {
    const other = await payload.findByID({ collection: 'territories', id: held, depth: 0 })
    return { result: 'elsewhere', territory: other.name }
  }
  if (relationId(sheet.underAuthorityOf) === territory)
    return { result: 'unchanged', sheet: sheet.id }
  // The sheet's own rule checks its start year (review ARCH-001): said here, never as Payload's bare « invalid field »
  const startYear = sheet.date.start.year
  if (typeof startYear === 'number' && !target.covers(startYear))
    return { result: 'startNotCovered', startYear }
  await payload.update({
    collection: 'place-periods',
    id: sheet.id,
    data: { underAuthorityOf: territory },
  })
  return { result: 'attached', sheet: sheet.id }
}

/**
 * Put cities under the authority of a territory at a year. A city the base refuses is said with its error, logged, and
 * the others go on.
 * @param payload - Payload
 * @param territoryId - the territory
 * @param year - the year, covered by one of its elements « sous l'autorité de »
 * @param places - the cities' places, by id
 * @returns what became of each city, in the order given
 * @throws {AttachRefusal} when no element of the territory covers the year
 */
export async function attachCitiesUnder(
  payload: AttachPort,
  territoryId: number | string,
  year: number,
  places: readonly (number | string)[]
): Promise<UnderResult[]> {
  const territory = Number(territoryId)
  // Payload's `find` takes a request carrying the whole Payload: the port is widened here, its `find` alone read
  const elements = await authorityElementsOfBase({ payload: payload as Payload }, territory)
  const index = authorityElementIndex(elements)
  const target: Target = {
    territory,
    covers: (at) => elementsInForce(index, territory, at).length > 0,
  }
  if (!target.covers(year)) {
    throw new AttachRefusal(
      `Aucun élément « sous l’autorité de » de ce territoire ne couvre ${String(year)} : ajoutez-le d’abord.`
    )
  }
  const results: UnderResult[] = []
  for (const place of places) {
    // Until its record is read, a place is said by its number
    let name = `lieu ${String(place)}`
    try {
      name = (await payload.findByID({ collection: 'places', id: place, depth: 0 })).name
      results.push({ place, name, ...(await attachOne(payload, target, year, place)) })
    } catch (error: unknown) {
      // Payload's own refusals are meant to be read; anything else stays in the server's log
      const message =
        error instanceof APIError
          ? error.message
          : 'erreur interne, le détail est dans la console du serveur'
      console.error(`[CMS] putting ${name} under territory ${String(territory)} failed`, error)
      results.push({ place, name, result: 'failed', error: message })
    }
  }
  return results
}
