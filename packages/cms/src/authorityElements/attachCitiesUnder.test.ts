import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

import { AttachRefusal } from '../attach/attachHandler'

import { attachCitiesUnder } from './attachCitiesUnder'

import type { Payload } from 'payload'

/**
 * The operation on a base of its own (CMS-777), every migration applied, so the sheet's own rules and hooks run as on
 * the dev's base: the cities of the duché de Bretagne in 1400.
 */

const folder = mkdtempSync(path.join(tmpdir(), 'cms-under-'))
const databaseUrl = `file:${path.join(folder, 'cms.db')}`
const ENGLISH = [{ language: 'en' as const, form: 'An English name' }]
let payload: Payload
let bretagne: number
let penthievre: number

/**
 * A place, by its name.
 * @param name - its name
 * @returns its id
 */
async function place(name: string): Promise<number> {
  const created = await payload.create({
    collection: 'places',
    data: { name, otherNames: ENGLISH, location: [-1.55, 47.2] } as never,
  })
  return created.id
}

/**
 * A sheet of 1400 for a place.
 * @param of - the place
 * @param rest - what else it holds
 * @returns its id
 */
async function sheet1400(of: number, rest: Record<string, unknown> = {}): Promise<number> {
  const created = await payload.create({
    collection: 'place-periods',
    data: { place: of, date: { start: { year: 1400 } }, importance: 'city', ...rest } as never,
  })
  return created.id
}

/**
 * A territory sovereign from a year.
 * @param name - its name
 * @param from - the year its element starts
 * @returns its id
 */
async function sovereignFrom(name: string, from: number): Promise<number> {
  const land = await payload.create({
    collection: 'territories',
    data: { name, kind: 'duchy', otherNames: ENGLISH } as never,
  })
  await payload.create({
    collection: 'authority-elements',
    data: {
      territory: land.id,
      answersTo: 'sovereign',
      nature: 'effective',
      date: { start: { year: from } },
    } as never,
  })
  return land.id
}

/**
 * A sheet, read back.
 * @param id - the sheet
 * @returns its territory, by id
 */
async function underOf(id: number): Promise<unknown> {
  return (await payload.findByID({ collection: 'place-periods', id, depth: 0 })).underAuthorityOf
}

beforeAll(async () => {
  process.env.DATABASE_URL = databaseUrl
  process.env.PAYLOAD_SECRET = 'test-secret-of-the-under-suite'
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
  bretagne = await sovereignFrom('duché de Bretagne', 939)
  penthievre = await sovereignFrom('comté de Penthièvre', 1034)
}, 60_000)

afterAll(async () => {
  await payload.destroy()
  rmSync(folder, { recursive: true, force: true })
})

/**
 * A port answering one territory sovereign from 939, the place « Vitré » and its sheets.
 * @param sheets - the place's sheets
 * @returns the port
 */
function standIn(sheets: unknown[]) {
  const element = {
    id: 1,
    territory: 9,
    answersTo: 'sovereign',
    nature: 'effective',
    date: { start: { year: 939 } },
  }
  return {
    find: vi.fn(({ collection }: { collection: string }) =>
      Promise.resolve({ docs: collection === 'authority-elements' ? [element] : sheets })
    ),
    findByID: vi.fn().mockResolvedValue({ name: 'Vitré' }),
    create: vi.fn(),
    update: vi.fn(),
  } as never
}

describe('attachCitiesUnder', () => {
  describe('happy path', () => {
    it('makes the sheet of a city with none in 1400, under the territory, with no source line', async () => {
      const nantes = await place('Nantes')
      const [result] = await attachCitiesUnder(payload, bretagne, 1400, [nantes])
      expect(result).toMatchObject({ place: nantes, name: 'Nantes', result: 'created' })
      const made = await payload.findByID({
        collection: 'place-periods',
        id: result?.result === 'created' ? result.sheet : 0,
        depth: 0,
      })
      expect(made).toMatchObject({
        date: { start: { year: 1400 } },
        importance: 'city',
        showInAtlas: false,
        underAuthorityOf: bretagne,
      })
      expect(made.testimonies).toEqual([])
    }, 60_000)

    it('puts a sheet under no territory under this one, its lines kept', async () => {
      const rennes = await place('Rennes')
      const id = await sheet1400(rennes)
      expect(await attachCitiesUnder(payload, bretagne, 1400, [rennes])).toEqual([
        { place: rennes, name: 'Rennes', result: 'attached', sheet: id },
      ])
      expect(await underOf(id)).toBe(bretagne)
    }, 60_000)
  })

  describe('variants', () => {
    it('changes nothing for a city already under the territory', async () => {
      const vannes = await place('Vannes')
      const id = await sheet1400(vannes, { underAuthorityOf: bretagne })
      expect(await attachCitiesUnder(payload, bretagne, 1400, [vannes])).toEqual([
        { place: vannes, name: 'Vannes', result: 'unchanged', sheet: id },
      ])
    }, 60_000)

    it('reads the territory of the holder’s title on a sheet the rechaining has not reached', async () => {
      const lamballe = await place('Lamballe')
      const person = await payload.create({
        collection: 'people',
        data: { name: 'Jean de Penthièvre', kind: 'person', otherNames: ENGLISH },
      })
      const title = await payload.create({
        collection: 'titles',
        data: {
          person: person.id,
          territory: penthievre,
          date: { start: { year: 1390 }, end: { year: 1410 } },
        },
      })
      const id = await sheet1400(lamballe, { holderTitle: title.id })
      expect(await attachCitiesUnder(payload, bretagne, 1400, [lamballe])).toEqual([
        {
          place: lamballe,
          name: 'Lamballe',
          result: 'elsewhere',
          territory: 'comté de Penthièvre',
        },
      ])
      expect(await underOf(id)).toBeNull()
    }, 60_000)
  })

  describe('the sheet’s own years (review ARCH-001)', () => {
    it('leaves a sheet starting before the territory is covered as it is, and says its start', async () => {
      const lannion = await place('Lannion')
      const late = await sovereignFrom('vicomté de Tréguier', 1300)
      const id = await sheet1400(lannion, { date: { start: { year: 1250 }, end: { year: 1450 } } })
      expect(await attachCitiesUnder(payload, late, 1400, [lannion])).toEqual([
        { place: lannion, name: 'Lannion', result: 'startNotCovered', startYear: 1250 },
      ])
      expect(await underOf(id)).toBeNull()
    }, 60_000)

    it('puts a sheet spanning years under the territory when an element covers its start too', async () => {
      const morlaix = await place('Morlaix')
      const id = await sheet1400(morlaix, { date: { start: { year: 1350 }, end: { year: 1450 } } })
      expect(await attachCitiesUnder(payload, bretagne, 1400, [morlaix])).toEqual([
        { place: morlaix, name: 'Morlaix', result: 'attached', sheet: id },
      ])
      expect(await underOf(id)).toBe(bretagne)
    }, 60_000)

    it('puts a sheet under the territory its holder’s title already names (review QUAL-003)', async () => {
      const dinan = await place('Dinan')
      const person = await payload.create({
        collection: 'people',
        data: { name: 'Jean IV de Bretagne', kind: 'person', otherNames: ENGLISH },
      })
      const title = await payload.create({
        collection: 'titles',
        data: {
          person: person.id,
          territory: bretagne,
          date: { start: { year: 1365 }, end: { year: 1399 } },
        },
      })
      const id = await sheet1400(dinan, { holderTitle: title.id })
      expect(await attachCitiesUnder(payload, bretagne, 1400, [dinan])).toEqual([
        { place: dinan, name: 'Dinan', result: 'attached', sheet: id },
      ])
      expect(await underOf(id)).toBe(bretagne)
    }, 60_000)
  })

  describe('managed errors', () => {
    it('leaves a city under another territory as it is, and says that territory', async () => {
      const guingamp = await place('Guingamp')
      const id = await sheet1400(guingamp, { underAuthorityOf: penthievre })
      expect(await attachCitiesUnder(payload, bretagne, 1400, [guingamp])).toEqual([
        {
          place: guingamp,
          name: 'Guingamp',
          result: 'elsewhere',
          territory: 'comté de Penthièvre',
        },
      ])
      expect(await underOf(id)).toBe(penthievre)
    }, 60_000)

    it('refuses a year no element of the territory covers, and writes nothing', async () => {
      const brest = await place('Brest')
      await expect(attachCitiesUnder(payload, penthievre, 1000, [brest])).rejects.toThrow(
        new AttachRefusal(
          'Aucun élément « sous l’autorité de » de ce territoire ne couvre 1000 : ajoutez-le d’abord.'
        )
      )
      const { totalDocs } = await payload.find({
        collection: 'place-periods',
        where: { place: { equals: brest } },
      })
      expect(totalDocs).toBe(0)
    }, 60_000)
  })

  describe('unmanaged errors', () => {
    it('says a city that cannot be found, logs it, and goes on with the others', async () => {
      const error = vi.spyOn(console, 'error').mockImplementation(() => undefined)
      const quimper = await place('Quimper')
      const results = await attachCitiesUnder(payload, bretagne, 1400, [999_999, quimper])
      expect(results[0]).toMatchObject({ place: 999_999, name: 'lieu 999999', result: 'failed' })
      expect(results[1]).toMatchObject({ place: quimper, result: 'created' })
      expect(error).toHaveBeenCalledWith(
        `[CMS] putting lieu 999999 under territory ${String(bretagne)} failed`,
        expect.any(Error)
      )
      error.mockRestore()
    }, 60_000)
  })

  describe('a base the form could not have made, through a stand-in (review QUAL-003)', () => {
    it('leaves a city with two sheets covering the year as it is, writing nothing', async () => {
      const port = standIn([
        { id: 1, date: { start: { year: 1400 } } },
        { id: 2, date: { start: { year: 1390 }, end: { year: 1410 } } },
      ])
      expect(await attachCitiesUnder(port, 9, 1400, [5])).toEqual([
        { place: 5, name: 'Vitré', result: 'severalSheets', count: 2 },
      ])
    })

    it('says a city whose sheet holds an unreadable date, logged, the others going on', async () => {
      const error = vi.spyOn(console, 'error').mockImplementation(() => undefined)
      const port = standIn([{ id: 1, date: { start: { year: 'mil quatre cents' } } }])
      expect(await attachCitiesUnder(port, 9, 1400, [5])).toEqual([
        {
          place: 5,
          name: 'Vitré',
          result: 'failed',
          error: 'erreur interne, le détail est dans la console du serveur',
        },
      ])
      expect(error).toHaveBeenCalledOnce()
      error.mockRestore()
    })
  })

  describe('edge cases', () => {
    it('takes the territory’s id as the route hands it, its digits as text', async () => {
      const dol = await place('Dol')
      const [result] = await attachCitiesUnder(payload, String(bretagne), 1400, [dol])
      expect(result).toMatchObject({ result: 'created' })
    }, 60_000)
  })
})
