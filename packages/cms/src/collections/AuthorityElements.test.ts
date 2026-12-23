import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

import {
  authorityElementIndex,
  territoryChain,
  territoryPaths,
} from '@europe-historical-atlas/core/data/territoryChain'

import { authorityElementsOfBase } from '../authorityElements/authorityElementsOfBase'

import type { Payload } from 'payload'

/**
 * The “under the authority of” elements in a real base (CMS-775) — Payload on a temporary SQLite file, never the dev's: the royaume de
 * France sovereign, the duché de Bretagne sovereign then under France, Nantes under the duchy in 1400; each name written
 * by the server, a loop and an uncovered suzerain refused, the chain read by `core` from what the base holds.
 */

const folder = mkdtempSync(path.join(tmpdir(), 'cms-periods-'))
const databaseUrl = `file:${path.join(folder, 'cms.db')}`
let payload: Payload
let france: number
let brittany: number
let england: number
let place: number
let source: number

/** The English line every territory needs (CMS-495) — not what these tests are about. */
const ENGLISH = [{ language: 'en' as const, form: 'An English name' }]

/**
 * Enter a territory.
 * @param name - its French name
 * @param kind - its kind
 * @returns its id
 */
async function territory(name: string, kind: 'duchy' | 'kingdom'): Promise<number> {
  const created = await payload.create({
    collection: 'territories',
    data: { name, kind, otherNames: ENGLISH },
  })
  return created.id
}

/**
 * Enter an element — through a loose shape, so a refused one can be tried as `cms:batch` would send it.
 * @param data - its fields
 * @returns the element saved
 */
function element(data: Record<string, unknown>) {
  return payload.create({ collection: 'authority-elements', data: data as never })
}

beforeAll(async () => {
  process.env.DATABASE_URL = databaseUrl
  process.env.PAYLOAD_SECRET = 'test-secret-of-the-periods-suite'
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
  france = await territory('royaume de France', 'kingdom')
  brittany = await territory('duché de Bretagne', 'duchy')
  england = await territory('royaume d’Angleterre', 'kingdom')
  await element({ territory: france, answersTo: 'sovereign', date: { start: { year: 987 } } })
  await element({ territory: brittany, answersTo: 'sovereign', date: { start: { year: 900 } } })
  await element({
    territory: brittany,
    answersTo: 'suzerain',
    suzerain: france,
    date: { start: { year: 1213 } },
  })
  const nantes = await payload.create({
    collection: 'places',
    data: {
      name: 'Nantes',
      otherNames: [{ language: 'en', form: 'Nantes' }],
      location: [-1.55, 47.22],
    },
  })
  place = nantes.id
  source = (
    await payload.create({
      collection: 'sources',
      data: { title: 'Leguay et Martin 1982', kind: 'scholarly' },
    })
  ).id
}, 60_000)

afterAll(async () => {
  await payload.destroy()
  rmSync(folder, { recursive: true, force: true })
})

describe('AuthorityElements', () => {
  describe('happy path', () => {
    it('writes each element’s name, never typed', async () => {
      const { docs } = await payload.find({
        collection: 'authority-elements',
        sort: 'id',
        depth: 0,
        pagination: false,
      })
      expect(docs.map((doc) => doc.label)).toEqual([
        'royaume de France — souverain (987)',
        'duché de Bretagne — souverain (900)',
        'duché de Bretagne → royaume de France (de fait, 1213)',
      ])
    })

    it('gives the duchy its chain from what the base holds: under France in 1400, sovereign in 1100', async () => {
      const index = authorityElementIndex(await authorityElementsOfBase({ payload }))
      const read = (year: number) =>
        territoryPaths(territoryChain(index, brittany, year)).map(
          (p) => `${p.territories.join('>')} ${p.end}`
        )
      expect(read(1400)).toEqual([`${String(brittany)}>${String(france)} sovereign`])
      expect(read(1100)).toEqual([`${String(brittany)} sovereign`])
    })

    it('puts a city under the duchy in 1400, the person as a bonus left empty', async () => {
      const sheet = await payload.create({
        collection: 'place-periods',
        data: {
          place,
          date: { start: { year: 1400 } },
          importance: 'city',
          underAuthorityOf: brittany,
          testimonies: [{ source, subject: 'importance', importance: 'city' }],
        } as never,
      })
      expect(sheet.underAuthorityOf).toMatchObject({ id: brittany })
    })
  })

  describe('variants', () => {
    it('renames its elements when the territory is renamed', async () => {
      const gascony = await territory('duché de Gascogne', 'duchy')
      await element({
        territory: gascony,
        answersTo: 'suzerain',
        suzerain: france,
        date: { start: { year: 1300 } },
      })
      await payload.update({
        collection: 'territories',
        id: gascony,
        data: { name: 'duché de Guyenne' },
      })
      const { docs } = await payload.find({
        collection: 'authority-elements',
        where: { territory: { equals: gascony } },
        depth: 0,
      })
      expect(docs[0]?.label).toBe('duché de Guyenne → royaume de France (de fait, 1300)')
    })

    it('saves an element without any source, its end given, its nature a homage', async () => {
      const saved = await element({
        territory: england,
        answersTo: 'suzerain',
        suzerain: france,
        nature: 'homage',
        date: { start: { year: 1259 }, end: { year: 1294 } },
      })
      expect(saved.label).toBe('royaume d’Angleterre → royaume de France (hommage, 1259–1294)')
    })

    // CARTO-794: a suzerain drawn on a map enters marked, for the map's year
    it('names an element a map proposed « proposé », and keeps the map’s name', async () => {
      const saved = await element({
        territory: england,
        answersTo: 'suzerain',
        suzerain: france,
        date: { start: { year: 1030 }, end: { year: 1030 } },
        proposed: true,
        proposedBy: ' 1030 ',
      })
      expect(saved.label).toBe(
        'royaume d’Angleterre → royaume de France (de fait, 1030–1030, proposé)'
      )
      expect(saved.proposedBy).toBe('1030')
    })

    it('empties the suzerain of an element that says sovereign', async () => {
      const saved = await element({
        territory: england,
        answersTo: 'sovereign',
        suzerain: france,
        date: { start: { year: 1066 } },
      })
      expect(saved.suzerain ?? null).toBeNull()
    })

    it('keeps the source lines a reading gives, and the source cited is then not deleted', async () => {
      const chronicle = (
        await payload.create({
          collection: 'sources',
          data: { title: 'Gillingham 1984', kind: 'scholarly' },
        })
      ).id
      const saved = await element({
        territory: england,
        answersTo: 'sovereign',
        date: { start: { year: 1154 } },
        lines: [{ source: chronicle, where: 'p. 12', quotation: 'Henri II, roi d’Angleterre' }],
      })
      expect(saved.lines).toHaveLength(1)
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      await expect(payload.delete({ collection: 'sources', id: chronicle })).rejects.toThrow(
        /élément/
      )
      warn.mockRestore()
    })
  })

  describe('managed errors', () => {
    it('refuses an element that closes a loop, naming it, and says so in the console', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      await expect(
        element({
          territory: france,
          answersTo: 'suzerain',
          suzerain: brittany,
          date: { start: { year: 1300 } },
        })
      ).rejects.toThrow(
        /boucle en 1300 : royaume de France → duché de Bretagne → royaume de France/
      )
      expect(warn).toHaveBeenCalledWith(expect.stringContaining('closes a loop'))
      warn.mockRestore()
    })

    it('refuses a suzerain no element covers at the start', async () => {
      await expect(
        element({
          territory: brittany,
          answersTo: 'suzerain',
          suzerain: france,
          date: { start: { year: 950 } },
        })
      ).rejects.toThrow(/Suzerain/)
    })

    it('refuses a city under a territory no element covers at its year', async () => {
      await expect(
        payload.create({
          collection: 'place-periods',
          data: {
            place,
            date: { start: { year: 800 } },
            importance: 'city',
            underAuthorityOf: brittany,
          } as never,
        })
      ).rejects.toThrow(/Sous l’autorité de/)
    })

    it('refuses a territory under itself, as a loop: the collection hook runs before the fields', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      await expect(
        element({
          territory: brittany,
          answersTo: 'suzerain',
          suzerain: brittany,
          date: { start: { year: 1300 } },
        })
      ).rejects.toThrow(/boucle en 1300 : duché de Bretagne → duché de Bretagne/)
      warn.mockRestore()
    })

    it('refuses to delete a territory an element cites', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      await expect(payload.delete({ collection: 'territories', id: france })).rejects.toThrow(
        /cité/
      )
      warn.mockRestore()
    })
  })

  describe('unmanaged errors', () => {
    it('refuses an element under a suzerain with no suzerain chosen', async () => {
      await expect(
        element({ territory: england, answersTo: 'suzerain', date: { start: { year: 1300 } } })
      ).rejects.toThrow(/Suzerain/)
    })
  })

  describe('edge cases', () => {
    it('names an unknown element « inconnu »', async () => {
      const lordship = await territory('seigneurie sans lecture', 'duchy')
      const saved = await element({
        territory: lordship,
        answersTo: 'unknown',
        date: { start: { year: 1200 } },
      })
      expect(saved.label).toBe('seigneurie sans lecture — inconnu (1200)')
    })

    it('refuses an update that turns an element into a loop, the fields it leaves out read from the saved one', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      const burgundy = await territory('duché de Bourgogne', 'duchy')
      await element({
        territory: burgundy,
        answersTo: 'suzerain',
        suzerain: france,
        date: { start: { year: 1032 } },
      })
      const king = await element({
        territory: france,
        answersTo: 'sovereign',
        date: { start: { year: 1500 } },
      })
      await expect(
        payload.update({
          collection: 'authority-elements',
          id: king.id,
          data: { answersTo: 'suzerain', suzerain: burgundy } as never,
        })
      ).rejects.toThrow(/boucle en 1500/)
      warn.mockRestore()
    })

    it('accepts an element whose suzerain is covered by an « unknown » element', async () => {
      const lordship = await territory('seigneurie inconnue', 'duchy')
      await element({ territory: lordship, answersTo: 'unknown', date: { start: { year: 1300 } } })
      const saved = await element({
        territory: england,
        answersTo: 'suzerain',
        suzerain: lordship,
        nature: 'homage',
        date: { start: { year: 1350 } },
      })
      expect(saved.label).toContain('seigneurie inconnue')
    })
  })
})
