import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

import { readLinks, readSheets, readTitles } from './readRows'
import { rechainWrite } from './rechainWrite'

import type { PlannedElement, RechainPlan } from './rechainPlan'
import type { Payload } from 'payload'

/**
 * The rechaining written in a real base (CMS-776) — Payload on a temporary SQLite file, never the dev's: elements
 * created from the sovereign down whatever their order in the plan, found again on a second run, a loop refused and
 * listed while the rest is written, the sheets put under their territory.
 */

const folder = mkdtempSync(path.join(tmpdir(), 'cms-rechain-'))
const databaseUrl = `file:${path.join(folder, 'cms.db')}`
let payload: Payload
let france: number
let brittany: number
let nantes: number
let sheet: number

/** The English line every record needs (CMS-495). */
const ENGLISH = [{ language: 'en' as const, form: 'An English name' }]

/**
 * Enter a territory.
 * @param name - its name
 * @returns its id
 */
async function territory(name: string): Promise<number> {
  return (
    await payload.create({
      collection: 'territories',
      data: { name, kind: 'duchy', otherNames: ENGLISH },
    })
  ).id
}

/**
 * A planned element.
 * @param of - its territory
 * @param start - its start year
 * @param under - its suzerain; absent → sovereign
 * @returns the element
 */
function planned(of: number, start: number, under?: number): PlannedElement {
  return {
    territory: of,
    answersTo: under === undefined ? 'sovereign' : 'suzerain',
    suzerain: under ?? null,
    nature: 'effective',
    date: { start: { year: start }, end: null },
    persons: [],
    lines: [],
    links: [],
    titles: [],
  }
}

/**
 * A plan of elements only.
 * @param elements - its elements
 * @returns the plan
 */
function plan(elements: PlannedElement[]): RechainPlan {
  return {
    elements,
    sheets: [],
    report: {
      selfLinks: [],
      samePerson: [],
      sovereignWithSuzerain: [],
      unreadable: [],
      addedUnknown: [],
      sheetsWithoutTerritory: [],
    },
  }
}

beforeAll(async () => {
  process.env.DATABASE_URL = databaseUrl
  process.env.PAYLOAD_SECRET = 'test-secret-of-the-rechain-suite'
  const { getPayload, readMigrationFiles } = await import('payload')
  const { default: config } = await import('../payload.config')
  const { migrateBase } = await import('../migrate/migrateBase')
  payload = await getPayload({ config })
  await migrateBase(
    payload,
    databaseUrl,
    new Date(),
    await readMigrationFiles({ payload }),
    () => []
  )
  france = await territory('royaume de France')
  brittany = await territory('duché de Bretagne')
  nantes = await territory('comté de Nantes')
  const source = (
    await payload.create({
      collection: 'sources',
      data: { title: 'Leguay 1982', kind: 'scholarly' },
    })
  ).id
  const place = await payload.create({
    collection: 'places',
    data: {
      name: 'Nantes',
      otherNames: [{ language: 'en', form: 'Nantes' }],
      location: [-1.55, 47.22],
    },
  })
  sheet = (
    await payload.create({
      collection: 'place-periods',
      data: {
        place: place.id,
        date: { start: { year: 1300 } },
        importance: 'city',
        testimonies: [{ source, subject: 'importance', importance: 'city' }],
      } as never,
    })
  ).id
}, 60_000)

afterAll(async () => {
  await payload.destroy()
  rmSync(folder, { recursive: true, force: true })
})

describe('rechainWrite', () => {
  describe('happy path', () => {
    it('creates the elements from the sovereign down, whatever their order in the plan', async () => {
      const written = await rechainWrite(
        payload,
        plan([
          planned(nantes, 1100, brittany),
          planned(brittany, 1100, france),
          planned(france, 987),
        ])
      )
      expect(written).toMatchObject({ created: 3, found: 0, refused: [] })
    })

    it('puts a sheet under its territory, its person a bonus', async () => {
      const person = (
        await payload.create({
          collection: 'people',
          data: { name: 'Jean IV', kind: 'person', otherNames: ENGLISH },
        })
      ).id
      await rechainWrite(payload, {
        ...plan([]),
        sheets: [{ id: sheet, territory: nantes, person }],
      })
      const read = await payload.findByID({ collection: 'place-periods', id: sheet, depth: 0 })
      expect(read).toMatchObject({ underAuthorityOf: nantes, holderPerson: person })
    })
  })

  describe('variants', () => {
    it('reads the titles, the links and the sheets straight from the migrated tables', async () => {
      const source = (
        await payload.create({
          collection: 'sources',
          data: { title: 'Cassard 1985', kind: 'scholarly' },
        })
      ).id
      const person = (
        await payload.create({
          collection: 'people',
          data: { name: 'Arthur II', kind: 'person', otherNames: ENGLISH },
        })
      ).id
      const king = (
        await payload.create({
          collection: 'people',
          data: { name: 'Philippe IV', kind: 'person', otherNames: ENGLISH },
        })
      ).id
      const duke = await payload.create({
        collection: 'titles',
        data: {
          person,
          territory: brittany,
          date: { start: { year: 1305 }, end: { year: 1312 } },
          lines: [{ source }],
        },
      })
      const crown = await payload.create({
        collection: 'titles',
        data: {
          person: king,
          territory: france,
          date: { start: { year: 1285 } },
          sovereign: true,
          lines: [{ source }],
        },
      })
      await payload.create({
        collection: 'hierarchy-links',
        data: {
          vassal: duke.id,
          answersTo: 'suzerain',
          suzerain: crown.id,
          nature: 'homage',
          date: { start: { year: 1305 } },
          lines: [{ source, where: 'p. 7' }],
        } as never,
      })
      const titles = await readTitles(payload)
      expect(titles.find((t) => t.id === duke.id)).toMatchObject({
        person,
        territory: brittany,
        sovereign: false,
        date: { start: { year: 1305 }, end: { year: 1312 } },
      })
      expect(titles.find((t) => t.id === crown.id)?.sovereign).toBe(true)
      expect((await readLinks(payload))[0]).toMatchObject({
        vassal: duke.id,
        suzerain: crown.id,
        nature: 'homage',
        lines: [{ source, where: 'p. 7' }],
      })
      expect((await readSheets(payload)).find((row) => row.id === sheet)).toMatchObject({
        year: 1300,
      })
    })

    it('finds again the elements of a second run, creating nothing twice', async () => {
      const written = await rechainWrite(
        payload,
        plan([planned(france, 987), planned(brittany, 1100, france)])
      )
      expect(written).toMatchObject({ created: 0, found: 2 })
    })
  })

  describe('managed errors', () => {
    it('lists an element the CMS refuses, a loop, and writes the rest', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      const normandy = await territory('duché de Normandie')
      const written = await rechainWrite(
        payload,
        plan([planned(france, 1200, nantes), planned(normandy, 1200, france)])
      )
      expect(written.refused).toHaveLength(1)
      expect(written.refused[0]?.reason).toMatch(/boucle/)
      expect(written.created).toBe(1)
      expect(warn).toHaveBeenCalledWith(expect.stringContaining('[CMS] rechain: the element of'))
      warn.mockRestore()
    })
  })

  // L4: N/A — a refusal of the base is the CMS's own (managed above); the plan is checked by its own suite

  describe('edge cases', () => {
    it('writes every sheet across a statement’s edge', async () => {
      const place = await payload.create({
        collection: 'places',
        data: {
          name: 'Rennes',
          otherNames: [{ language: 'en', form: 'Rennes' }],
          location: [-1.68, 48.11],
        },
      })
      const source = (
        await payload.create({
          collection: 'sources',
          data: { title: 'Rennes 1990', kind: 'scholarly' },
        })
      ).id
      const ids: number[] = []
      for (const year of [1300, 1310, 1320])
        ids.push(
          (
            await payload.create({
              collection: 'place-periods',
              data: {
                place: place.id,
                date: { start: { year } },
                importance: 'city',
                testimonies: [{ source, subject: 'importance', importance: 'city' }],
              } as never,
            })
          ).id
        )
      const sheets = ids.map((id) => ({ id, territory: brittany, person: null }))
      await rechainWrite(payload, { ...plan([]), sheets }, 2)
      const read = await readSheets(payload)
      expect(ids.map((id) => read.find((row) => row.id === id)?.underAuthorityOf)).toEqual([
        brittany,
        brittany,
        brittany,
      ])
    })

    it('leaves a sheet already under a territory as it is', async () => {
      await rechainWrite(payload, {
        ...plan([]),
        sheets: [{ id: sheet, territory: brittany, person: null }],
      })
      const read = await payload.findByID({ collection: 'place-periods', id: sheet, depth: 0 })
      expect(read.underAuthorityOf).toBe(nantes)
    })
  })
})
