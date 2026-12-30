import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

import { sql } from '@payloadcms/db-sqlite'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import { readAllSyncHandler, readSyncHandler, writeSyncHandler } from './syncEndpoints'

import type { SyncRouteRequest } from './syncEndpoints'
import type { SyncRequest } from '@europe-historical-atlas/core/data/territorySyncExchange'
import type { Payload } from 'payload'

/** The two routes over a real base (CARTO-794) — Payload on a temporary SQLite file, never the dev's. */

const folder = mkdtempSync(path.join(tmpdir(), 'cms-sync-'))
const databaseUrl = `file:${path.join(folder, 'cms.db')}`
let payload: Payload
let sicily: number
let aragon: number
let calabria: number

/**
 * Enter a territory.
 * @param name - its French name
 * @returns its number
 */
async function territory(name: string): Promise<number> {
  const created = await payload.create({
    collection: 'territories',
    data: { name, kind: 'kingdom', otherNames: [{ language: 'en', form: name }] },
  })
  return created.id
}

/**
 * A request to one of the routes.
 * @param id - the territory
 * @param fields - the year read, or the body written
 * @returns the request, signed in
 */
function request(id: number, fields: Partial<SyncRouteRequest> = {}): SyncRouteRequest {
  return {
    user: { id: 1 } as never,
    payload,
    query: {},
    routeParams: { id: String(id) },
    ...fields,
  }
}

/**
 * Write on a territory.
 * @param id - the territory
 * @param asked - what to change of a request of the map of 1500
 * @returns the status and the body
 */
async function write(id: number, asked: Partial<SyncRequest>) {
  const body = { year: 1500, map: '1500', values: {}, above: [], ...asked }
  const response = await writeSyncHandler(request(id, { json: () => Promise.resolve(body) }))
  return { status: response.status, body: (await response.json()) as Record<string, unknown> }
}

/**
 * The elements of a territory, as the admin names them.
 * @param id - the territory
 * @returns the names, by start
 */
async function elementsOf(id: number): Promise<unknown[]> {
  const { docs } = await payload.find({
    collection: 'authority-elements',
    where: { territory: { equals: id } },
    sort: 'date.start.year',
    depth: 0,
  })
  return docs.map((doc) => doc.label)
}

beforeAll(async () => {
  process.env.DATABASE_URL = databaseUrl
  process.env.PAYLOAD_SECRET = 'test-secret-of-the-sync-suite'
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
}, 60_000)

beforeEach(async () => {
  vi.spyOn(console, 'warn').mockImplementation(() => undefined)
  aragon = await territory('couronne d’Aragon')
  sicily = await territory('royaume de Sicile')
  calabria = await territory('Calabre citérieure')
})

afterAll(async () => {
  await payload.destroy()
  rmSync(folder, { recursive: true, force: true })
})

describe('the Cartographer’s synchronisation', () => {
  describe('happy path', () => {
    it('writes the values picked and answers the territory as the base now holds it', async () => {
      const { status, body } = await write(sicily, {
        values: {
          shortName: 'Sicile',
          nameEn: 'Kingdom of Sicily',
          shortNameEn: 'Sicily',
          colour: '#0768f0',
          existsFrom: 1130,
          rank: 'duchy',
        },
      })
      expect(status).toBe(200)
      expect(body).toEqual({
        id: sicily,
        name: 'royaume de Sicile',
        wikidata: null,
        kind: 'duchy',
        existsFrom: 1130,
        existsTo: null,
        shortName: 'Sicile',
        nameEn: 'Kingdom of Sicily',
        shortNameEn: 'Sicily',
        colour: '#0768f0',
        suzerain: null,
        suzerainName: null,
      })
      const read = await readSyncHandler(request(sicily, { query: { year: '1500' } }))
      expect(await read.json()).toEqual(body)
    })

    it('enters the map’s suzerain for its year, proposed, and the chain above it', async () => {
      const { body } = await write(calabria, {
        values: { suzerain: sicily },
        above: [
          { territory: aragon, above: 'sovereign' },
          { territory: sicily, above: aragon },
        ],
      })
      expect(body).toMatchObject({ suzerain: sicily, suzerainName: 'royaume de Sicile' })
      expect(await elementsOf(calabria)).toEqual([
        'Calabre citérieure → royaume de Sicile (de fait, 1500–1500, proposé)',
      ])
      expect(await elementsOf(sicily)).toEqual([
        'royaume de Sicile → couronne d’Aragon (de fait, 1500–1500, proposé)',
      ])
      expect(await elementsOf(aragon)).toEqual([
        'couronne d’Aragon — souverain (1500–1500, proposé)',
      ])
    })
  })

  // CARTO-842: a whole map compared at once
  describe('every territory at once', () => {
    it('answers each as its own reading does', async () => {
      await write(sicily, {
        values: { suzerain: aragon, shortNameEn: 'Sicily', existsFrom: 1130, colour: '#0768f0' },
        above: [{ territory: aragon, above: 'sovereign' }],
      })
      const all = await readAllSyncHandler(request(0, { query: { year: '1500' } }))
      const { territories } = (await all.json()) as { territories: { id: number }[] }
      for (const id of [aragon, sicily, calabria]) {
        const one = await readSyncHandler(request(id, { query: { year: '1500' } }))
        expect(territories.find((each) => each.id === id)).toEqual(await one.json())
      }
    })

    it('answers nobody who is not signed in, nor a request with no year', async () => {
      const signedOut = await readAllSyncHandler(
        request(0, { user: null, query: { year: '1500' } })
      )
      expect(signedOut.status).toBe(401)
      expect((await readAllSyncHandler(request(0))).status).toBe(400)
    })
  })

  describe('variants', () => {
    it('corrects a suzerain a reading gave, from the map’s year on, the years before kept', async () => {
      await payload.create({
        collection: 'authority-elements',
        data: {
          territory: sicily,
          answersTo: 'sovereign',
          date: { start: { year: 1130 } },
        } as never,
      })
      const { body } = await write(sicily, {
        values: { suzerain: aragon },
        above: [{ territory: aragon, above: 'sovereign' }],
      })
      expect(body.suzerain).toBe(aragon)
      expect(await elementsOf(sicily)).toEqual([
        'royaume de Sicile — souverain (1130–1499)',
        'royaume de Sicile → couronne d’Aragon (de fait, 1500, proposé)',
      ])
    })

    it('puts a reading that starts in the map’s year in the bin, whole, and follows the map', async () => {
      const read = await payload.create({
        collection: 'authority-elements',
        data: {
          territory: sicily,
          answersTo: 'sovereign',
          date: { start: { year: 1500 } },
        } as never,
      })
      const { body } = await write(sicily, {
        values: { suzerain: aragon },
        above: [{ territory: aragon, above: 'sovereign' }],
      })
      expect(body.suzerain).toBe(aragon)
      expect(await elementsOf(sicily)).toEqual([
        'royaume de Sicile → couronne d’Aragon (de fait, 1500, proposé)',
      ])
      const binned = await payload.findByID({
        collection: 'authority-elements',
        id: read.id,
        trash: true,
      })
      expect(binned).toMatchObject({ label: read.label, answersTo: 'sovereign', proposed: false })
      expect(binned.deletedAt).toBeTruthy()
    })

    it('sets aside what the reading hid: an older one, and a homage', async () => {
      const elements = [
        { answersTo: 'sovereign', date: { start: { year: 1130 } } },
        { answersTo: 'sovereign', date: { start: { year: 1500 } } },
        { answersTo: 'sovereign', nature: 'homage', date: { start: { year: 1200 } } },
      ]
      for (const data of elements)
        await payload.create({
          collection: 'authority-elements',
          data: { territory: sicily, ...data } as never,
        })
      const { body } = await write(sicily, {
        values: { suzerain: aragon },
        above: [{ territory: aragon, above: 'sovereign' }],
      })
      expect(body.suzerain).toBe(aragon)
      expect(await elementsOf(sicily)).toEqual([
        'royaume de Sicile — souverain (1130–1499)',
        'royaume de Sicile — souverain (1200–1499)',
        'royaume de Sicile → couronne d’Aragon (de fait, 1500, proposé)',
      ])
    })

    it('ends where the reading it replaces ended', async () => {
      await payload.create({
        collection: 'authority-elements',
        data: {
          territory: sicily,
          answersTo: 'sovereign',
          date: { start: { year: 1130 }, end: { year: 1713 } },
        } as never,
      })
      await write(sicily, {
        values: { suzerain: aragon },
        above: [{ territory: aragon, above: 'sovereign' }],
      })
      expect((await elementsOf(sicily)).at(-1)).toBe(
        'royaume de Sicile → couronne d’Aragon (de fait, 1500–1713, proposé)'
      )
    })

    // The review of 2026-12-23: Payload keeps a part left out, so 1499 took the day a book gives for 1712
    it('gives the end it writes no month nor day of the one it replaces', async () => {
      const { id } = await payload.create({
        collection: 'authority-elements',
        data: {
          territory: sicily,
          answersTo: 'sovereign',
          date: { start: { year: 1130 }, end: { year: 1712, month: 2, day: 29, circa: true } },
        } as never,
      })
      const { status } = await write(sicily, {
        values: { suzerain: aragon },
        above: [{ territory: aragon, above: 'sovereign' }],
      })
      expect(status).toBe(200)
      const { date } = await payload.findByID({ collection: 'authority-elements', id, depth: 0 })
      expect(date.end).toMatchObject({ year: 1499, month: null, day: null, circa: false })
    })

    it('replaces a suzerain a map proposed in the same year', async () => {
      const above = [{ territory: aragon, above: 'sovereign' as const }]
      await write(sicily, { values: { suzerain: aragon }, above })
      await write(sicily, { values: { suzerain: 'sovereign' } })
      expect(await elementsOf(sicily)).toEqual([
        'royaume de Sicile — souverain (1500–1500, proposé)',
      ])
    })

    it('writes the English short name beside the English name, the other lines as they were', async () => {
      const otherNames = [
        { language: 'en' as const, form: 'Kingdom of Sicily' },
        { language: 'de' as const, form: 'Königreich Sizilien', shortForm: 'Sizilien' },
      ]
      await payload.update({ collection: 'territories', id: sicily, data: { otherNames } })
      await write(sicily, { values: { shortNameEn: 'Sicily' } })
      const written = await payload.findByID({ collection: 'territories', id: sicily, depth: 0 })
      expect(written.otherNames).toMatchObject([
        { ...otherNames[0], shortForm: 'Sicily' },
        otherNames[1],
      ])
      const { body } = await write(sicily, { values: { shortNameEn: null } })
      expect(body.shortNameEn).toBeNull()
    })

    // CMS-832: Moscow's principalities, brown under the Horde in 1400, green in 1500
    it('gives the period in force another colour, the territory’s own and the other years left as they were', async () => {
      await payload.update({
        collection: 'territories',
        id: sicily,
        data: { colour: '#0768f0' },
      })
      for (const year of [1130, 1450])
        await payload.create({
          collection: 'authority-elements',
          data: { territory: sicily, answersTo: 'sovereign', date: { start: { year } } } as never,
        })
      const { body } = await write(sicily, { values: { colour: '#7a1f3d' } })
      expect(body.colour).toBe('#7a1f3d')
      const before = await readSyncHandler(request(sicily, { query: { year: '1400' } }))
      expect(await before.json()).toMatchObject({ colour: '#0768f0' })
      const { colour } = await payload.findByID({ collection: 'territories', id: sicily })
      expect(colour).toBe('#0768f0')
      // Its own again: the period carries none
      expect((await write(sicily, { values: { colour: '#0768f0' } })).body.colour).toBe('#0768f0')
      const { docs } = await payload.find({
        collection: 'authority-elements',
        where: { territory: { equals: sicily } },
      })
      expect(docs.map((doc) => doc.colour ?? null)).toEqual([null, null])
    })

    it('gives the colour to the element the map’s suzerain enters in the same write, « no colour » too', async () => {
      await payload.update({ collection: 'territories', id: sicily, data: { colour: '#0768f0' } })
      const { body } = await write(sicily, {
        values: { suzerain: aragon, colour: 'none' },
        above: [{ territory: aragon, above: 'sovereign' }],
      })
      expect(body).toMatchObject({ suzerain: aragon, colour: 'none' })
      const { colour } = await payload.findByID({ collection: 'territories', id: sicily })
      expect(colour).toBe('#0768f0')
    })

    it('keeps the colour worn that year when the suzerain alone is picked', async () => {
      await payload.update({ collection: 'territories', id: sicily, data: { colour: '#0768f0' } })
      await write(sicily, { values: { suzerain: 'sovereign' } })
      await write(sicily, { values: { colour: '#7a1f3d' } })
      const { body } = await write(sicily, {
        values: { suzerain: aragon },
        above: [{ territory: aragon, above: 'sovereign' }],
      })
      expect(body).toMatchObject({ suzerain: aragon, colour: '#7a1f3d' })
    })

    it('takes the period’s colour off for a map with none, never the territory’s own', async () => {
      await payload.update({ collection: 'territories', id: sicily, data: { colour: '#0768f0' } })
      await write(sicily, { values: { suzerain: 'sovereign' } })
      await write(sicily, { values: { colour: '#7a1f3d' } })
      expect((await write(sicily, { values: { colour: null } })).body.colour).toBe('#0768f0')
      const again = await write(sicily, { values: { colour: null } })
      expect(again.status).toBe(400)
      expect(JSON.stringify(again.body)).toContain('couleur par défaut')
      const { colour } = await payload.findByID({ collection: 'territories', id: sicily })
      expect(colour).toBe('#0768f0')
    })

    it('gives the colour to the territory when it has none yet, its element left without one', async () => {
      await write(sicily, { values: { suzerain: 'sovereign' } })
      await write(sicily, { values: { colour: '#0768f0' } })
      const { colour } = await payload.findByID({ collection: 'territories', id: sicily })
      expect(colour).toBe('#0768f0')
    })

    it('empties a value', async () => {
      await write(sicily, { values: { existsTo: 1816, colour: '#0768f0' } })
      const { body } = await write(sicily, { values: { existsTo: null, colour: null } })
      expect(body).toMatchObject({ existsTo: null, colour: null })
    })
  })

  describe('managed errors', () => {
    it('answers nobody who is not signed in', async () => {
      const asked = request(sicily, { user: null, query: { year: '1500' } })
      expect((await readSyncHandler(asked)).status).toBe(401)
      expect((await writeSyncHandler(asked)).status).toBe(401)
    })

    it('hands back the CMS’s own words, the record left as it was', async () => {
      const { status, body } = await write(sicily, {
        values: { suzerain: sicily, shortName: 'Sicile' },
      })
      expect(status).toBe(400)
      expect(JSON.stringify(body)).toContain('boucle')
      const read = await readSyncHandler(request(sicily, { query: { year: '1500' } }))
      expect(await read.json()).toMatchObject({ shortName: null })
    })

    // The review of 2026-12-23: the reading was cut before the new element was refused
    it('takes everything back when it is refused halfway', async () => {
      await payload.create({
        collection: 'authority-elements',
        data: {
          territory: sicily,
          answersTo: 'sovereign',
          date: { start: { year: 1130 } },
        } as never,
      })
      const { status } = await write(sicily, {
        values: { suzerain: sicily },
        above: [{ territory: aragon, above: 'sovereign' }],
      })
      expect(status).toBe(400)
      expect(await elementsOf(sicily)).toEqual(['royaume de Sicile — souverain (1130)'])
      expect(await elementsOf(aragon)).toEqual([])
    })

    it('takes the suzerain back when the record is refused after it', async () => {
      const { status } = await write(sicily, {
        values: { suzerain: aragon, rank: 'no such kind' },
        above: [{ territory: aragon, above: 'sovereign' }],
      })
      expect(status).toBe(400)
      expect(await elementsOf(sicily)).toEqual([])
    })

    it('takes the period’s colour back when the record is refused after it', async () => {
      await payload.update({ collection: 'territories', id: sicily, data: { colour: '#0768f0' } })
      await write(sicily, { values: { suzerain: 'sovereign' } })
      const { status } = await write(sicily, {
        values: { colour: '#7a1f3d', rank: 'no such kind' },
      })
      expect(status).toBe(400)
      const read = await readSyncHandler(request(sicily, { query: { year: '1500' } }))
      expect(await read.json()).toMatchObject({ colour: '#0768f0' })
    })

    it('takes an element out of the bin again when the rest is refused', async () => {
      const above = [{ territory: aragon, above: 'sovereign' as const }]
      await write(sicily, { values: { suzerain: aragon }, above })
      const before = await elementsOf(sicily)
      await write(sicily, { values: { suzerain: 'sovereign', rank: 'no such kind' } })
      expect(await elementsOf(sicily)).toEqual(before)
    })

    it('says the refusal, and logs a write it could not take back', async () => {
      const loud = vi.spyOn(console, 'error').mockImplementation(() => undefined)
      const taken = vi.spyOn(payload, 'delete').mockRejectedValue(new Error('disk full'))
      const { status } = await write(sicily, {
        values: { suzerain: sicily },
        above: [{ territory: aragon, above: 'sovereign' }],
      })
      taken.mockRestore()
      expect(status).toBe(400)
      expect(loud).toHaveBeenCalledWith(
        expect.stringContaining('could not be taken back'),
        expect.any(Error)
      )
      loud.mockRestore()
    })

    it('refuses a suzerain sent as a text, never read as « sovereign »', async () => {
      expect((await write(sicily, { values: { suzerain: String(aragon) } })).status).toBe(400)
      expect(await elementsOf(sicily)).toEqual([])
    })

    it('refuses an English short name on a record with no English name, and says what to do', async () => {
      await payload.db.drizzle.run(
        sql`DELETE FROM territories_other_names WHERE _parent_id = ${sicily}`
      )
      const { status, body } = await write(sicily, { values: { shortNameEn: 'Sicily' } })
      expect(status).toBe(400)
      expect(JSON.stringify(body)).toContain('pas de nom anglais')
    })

    // CARTO-843
    it('adds the English line a record lacks, the English name with it', async () => {
      await payload.db.drizzle.run(
        sql`DELETE FROM territories_other_names WHERE _parent_id = ${sicily}`
      )
      const names = { nameEn: 'Kingdom of Sicily', shortNameEn: 'Sicily' }
      expect((await write(sicily, { values: names })).body).toMatchObject(names)
    })

    it('refuses to empty the English name, which the CMS requires, and keeps it', async () => {
      const { status, body } = await write(sicily, { values: { nameEn: null } })
      expect(status).toBe(400)
      expect(JSON.stringify(body)).toContain('Le nom en anglais est obligatoire')
      const read = await readSyncHandler(request(sicily, { query: { year: '1500' } }))
      expect(await read.json()).toHaveProperty('nameEn', expect.any(String))
    })

    it('says a request it cannot read', async () => {
      expect((await write(sicily, { values: { id: 4 } as never })).status).toBe(400)
      expect((await readSyncHandler(request(sicily, { query: {} }))).status).toBe(400)
    })
  })

  // L4: N/A — what is no refusal of the CMS goes on to Payload, which answers 500

  describe('edge cases', () => {
    it('writes nothing for no value', async () => {
      expect((await write(sicily, {})).status).toBe(200)
      expect(await elementsOf(sicily)).toEqual([])
    })
  })
})
