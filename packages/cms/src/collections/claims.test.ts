import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import type { Payload } from 'payload'

/**
 * What may be deleted, put in the bin, restored or entered twice, in a real base — Payload on a temporary SQLite file,
 * never the dev's: the duchy of Brittany with its element « sous l'autorité de », sourced and naming a duke, entered
 * once before every test. The elements' own rules are `AuthorityElements.test.ts`.
 */

const folder = mkdtempSync(path.join(tmpdir(), 'cms-claims-'))
const databaseUrl = `file:${path.join(folder, 'cms.db')}`
let payload: Payload
let source: number
let brittany: number
let duke: number
let element: number

/** The English line every territory needs since 2026-11-23 (CMS-495) — its form is not what these tests are about. */
const ENGLISH = [{ language: 'en' as const, form: 'An English name' }]

beforeAll(async () => {
  process.env.DATABASE_URL = databaseUrl
  process.env.PAYLOAD_SECRET = 'test-secret-of-the-claims-suite'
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
  const created = await payload.create({
    collection: 'sources',
    data: { title: 'Chédeville et Tonnerre 1987', kind: 'scholarly' },
  })
  source = created.id
  duke = (
    await payload.create({
      collection: 'people',
      data: { name: 'Alain IV', kind: 'person', otherNames: ENGLISH },
    })
  ).id
  brittany = (
    await payload.create({
      collection: 'territories',
      data: { name: 'duché de Bretagne', kind: 'duchy', otherNames: ENGLISH },
    })
  ).id
  element = (
    await payload.create({
      collection: 'authority-elements',
      data: {
        territory: brittany,
        answersTo: 'sovereign',
        nature: 'effective',
        date: { start: { year: 1084 }, end: { year: 1112 } },
        lines: [{ source }],
        persons: [{ person: duke }],
      },
    })
  ).id
}, 60_000)

afterAll(async () => {
  await payload.destroy()
  rmSync(folder, { recursive: true, force: true })
})

/**
 * Enter a place, a source of its own and its sheet for 1100, as the historian does for a village.
 * @param name - the place's name
 * @returns the three ids
 */
async function entered(name: string): Promise<{ place: number; own: number; sheet: number }> {
  const place = await payload.create({
    collection: 'places',
    data: { name, otherNames: [{ language: 'en', form: name }], location: [7.0, 51.2] },
  })
  const own = await payload.create({
    collection: 'sources',
    data: { title: `Page de ${name}`, kind: 'scholarly' },
  })
  const sheet = await payload.create({
    collection: 'place-periods',
    data: {
      place: place.id,
      date: { start: { year: 1100 } },
      importance: 'city',
      testimonies: [{ source: own.id, subject: 'importance', importance: 'city' }],
    },
  })
  return { place: place.id, own: own.id, sheet: sheet.id }
}

const now = (): string => new Date().toISOString()

const restore = (collection: 'places' | 'place-periods', id: number) =>
  payload.update({ collection, id, data: { deletedAt: null }, trash: true })

const trashSource = () =>
  payload.update({ collection: 'sources', id: source, data: { deletedAt: now() } })

describe('what a record cited, doubled or in the bin allows', () => {
  describe('edge cases', () => {
    it('lets any number of records go without a Wikidata id, empty or absent', async () => {
      await payload.create({
        collection: 'people',
        data: { name: 'Gerbert', kind: 'person', otherNames: ENGLISH },
      })
      await payload.create({
        collection: 'people',
        data: { name: 'Gerberge', kind: 'person', otherNames: ENGLISH },
      })
      await payload.create({
        collection: 'people',
        data: { name: 'Gerold', kind: 'person', otherNames: ENGLISH, wikidata: '' },
      })
      const saved = await payload.create({
        collection: 'people',
        data: { name: 'Gerlinde', kind: 'person', otherNames: ENGLISH, wikidata: '' },
      })
      expect(saved.wikidata ?? null).toBeNull()
    })
  })

  describe('managed errors', () => {
    // The dev, 2026-11-15: « il faut plus jamais qu'il y ait de doublons » — Humbert II was entered twice by a correction.
    it('refuses a second person with a Wikidata id another holds, at a creation and at a correction', async () => {
      await payload.create({
        collection: 'people',
        data: {
          name: 'Humbert II de Savoie',
          kind: 'person',
          otherNames: ENGLISH,
          wikidata: 'Q553289',
        },
      })
      await expect(
        payload.create({
          collection: 'people',
          data: { name: 'Humbert II', kind: 'person', otherNames: ENGLISH, wikidata: 'Q553289' },
        })
      ).rejects.toThrow('wikidata')
      const other = await payload.create({
        collection: 'people',
        data: { name: 'Humbert de Maurienne', kind: 'person', otherNames: ENGLISH },
      })
      await expect(
        payload.update({ collection: 'people', id: other.id, data: { wikidata: 'Q553289' } })
      ).rejects.toThrow('wikidata')
    })

    it('refuses a second place with a Wikidata id another holds', async () => {
      await payload.create({
        collection: 'places',
        data: {
          name: 'Erfurt',
          otherNames: [{ language: 'en', form: 'Erfurt' }],
          location: [11.03, 50.98],
          wikidata: 'Q1729',
        },
      })
      await expect(
        payload.create({
          collection: 'places',
          data: {
            name: 'Erfurt (bis)',
            otherNames: [{ language: 'en', form: 'Erfurt (bis)' }],
            location: [11.03, 50.98],
            wikidata: 'Q1729',
          },
        })
      ).rejects.toThrow('wikidata')
    })

    it('refuses a second territory with a Wikidata id another holds', async () => {
      await payload.create({
        collection: 'territories',
        data: {
          name: 'duché d’Apulie et de Calabre',
          kind: 'duchy',
          wikidata: 'Q3715874',
          otherNames: ENGLISH,
        },
      })
      await expect(
        payload.create({
          collection: 'territories',
          data: { name: 'Apulie', kind: 'duchy', wikidata: 'Q3715874', otherNames: ENGLISH },
        })
      ).rejects.toThrow('wikidata')
    })

    it('refuses to delete a person or a territory an element names, naming the element', async () => {
      await expect(payload.delete({ collection: 'people', id: duke })).rejects.toThrow(
        'Cette personne est citée par 1 fiche(s) : « duché de Bretagne'
      )
      await expect(payload.delete({ collection: 'territories', id: brittany })).rejects.toThrow(
        'Ce territoire est cité par 1 fiche(s) : « duché de Bretagne'
      )
    })

    // CMS-509: the registers' citers read from the schema — a house names a person
    it('refuses to delete a person a house of the register names', async () => {
      const founder = await payload.create({
        collection: 'people',
        data: {
          name: 'Robert le Fort',
          otherNames: [{ language: 'en', form: 'Robert the Strong' }],
          kind: 'person',
        },
      })
      await payload.create({
        collection: 'people',
        data: {
          name: 'Robertiens',
          otherNames: [{ language: 'en', form: 'Robertians' }],
          kind: 'house',
          founder: founder.id,
        },
      })
      await expect(payload.delete({ collection: 'people', id: founder.id })).rejects.toThrow(
        '« Robertiens » (people)'
      )
    })

    it('refuses to put in the bin a territory an element names, the same rule as its deletion', async () => {
      await expect(
        payload.update({ collection: 'territories', id: brittany, data: { deletedAt: now() } })
      ).rejects.toThrow('Ce territoire est cité par 1 fiche(s)')
    })
  })

  // CMS-454, the dev, 2026-11-18: the historian undoes its own errors over MCP — « je n'efface plus tes erreurs ». A
  // deletion goes through these hooks whoever asks for it.
  describe('undoing an entry: a sheet, its place, its source', () => {
    it('refuses to delete a place a city sheet stands on, naming the sheet', async () => {
      const { place } = await entered('Ohligs')
      await expect(payload.delete({ collection: 'places', id: place })).rejects.toThrow(
        'Ce lieu est cité par 1 fiche(s) de ville : « Ohligs — 1100 »'
      )
      expect((await payload.findByID({ collection: 'places', id: place })).id).toBe(place)
    }, 60_000)

    it('refuses to delete a source a city sheet’s line cites, naming the sheet', async () => {
      const { own } = await entered('Barl')
      await expect(payload.delete({ collection: 'sources', id: own })).rejects.toThrow(
        'Cette source est citée par 1 fiche(s) de ville : « Barl — 1100 »'
      )
    }, 60_000)

    it('refuses to delete a source an element’s line cites', async () => {
      await expect(payload.delete({ collection: 'sources', id: source })).rejects.toThrow(
        'Cette source est citée par'
      )
      expect((await payload.findByID({ collection: 'sources', id: source })).id).toBe(source)
    })

    it('undoes an entry from the sheet down: the sheet, then its place, then its source', async () => {
      const { place, own, sheet } = await entered('Solingen')
      await payload.delete({ collection: 'place-periods', id: sheet })
      await payload.delete({ collection: 'places', id: place })
      await payload.delete({ collection: 'sources', id: own })
      const left = await Promise.all([
        payload.find({ collection: 'place-periods', where: { id: { equals: sheet } } }),
        payload.find({ collection: 'places', where: { id: { equals: place } } }),
        payload.find({ collection: 'sources', where: { id: { equals: own } } }),
      ])
      expect(left.map(({ totalDocs }) => totalDocs)).toEqual([0, 0, 0])
    }, 60_000)

    it('keeps a source two sheets cite when one of them is deleted, and still refuses its deletion', async () => {
      const first = await entered('Wald')
      const second = await payload.create({
        collection: 'places',
        data: {
          name: 'Gräfrath',
          otherNames: [{ language: 'en', form: 'Gräfrath' }],
          location: [7.07, 51.21],
        },
      })
      await payload.create({
        collection: 'place-periods',
        data: {
          place: second.id,
          date: { start: { year: 1100 } },
          importance: 'city',
          testimonies: [{ source: first.own, subject: 'importance', importance: 'city' }],
        },
      })
      await payload.delete({ collection: 'place-periods', id: first.sheet })
      await expect(payload.delete({ collection: 'sources', id: first.own })).rejects.toThrow(
        '« Gräfrath — 1100 »'
      )
    }, 60_000)
  })

  // CMS-508: an error is undone into the bin, an update writing `deletedAt`, and comes back from it whole.
  describe('the bin: a sheet, its place, its source', () => {
    it('puts a sheet in the bin, out of every search, and gives it back with its source lines', async () => {
      const { sheet } = await entered('Haan')
      await payload.update({ collection: 'place-periods', id: sheet, data: { deletedAt: now() } })
      const plain = await payload.find({
        collection: 'place-periods',
        where: { id: { equals: sheet } },
      })
      const binned = await payload.find({
        collection: 'place-periods',
        where: { id: { equals: sheet } },
        trash: true,
      })
      expect([plain.totalDocs, binned.totalDocs]).toEqual([0, 1])

      const back = await payload.update({
        collection: 'place-periods',
        id: sheet,
        data: { deletedAt: null },
        trash: true,
      })
      expect([back.deletedAt, back.testimonies?.length]).toEqual([null, 1])
    }, 60_000)

    it('refuses to put in the bin a place a city sheet stands on, naming the sheet', async () => {
      const { place } = await entered('Hilden')
      await expect(
        payload.update({ collection: 'places', id: place, data: { deletedAt: now() } })
      ).rejects.toThrow('Ce lieu est cité par 1 fiche(s) de ville : « Hilden — 1100 »')
      expect((await payload.findByID({ collection: 'places', id: place })).deletedAt).toBeFalsy()
    }, 60_000)

    it('undoes an entry into the bin from the sheet down: the sheet, then its place, then its source', async () => {
      const { place, own, sheet } = await entered('Erkrath')
      await payload.update({ collection: 'place-periods', id: sheet, data: { deletedAt: now() } })
      await payload.update({ collection: 'places', id: place, data: { deletedAt: now() } })
      await payload.update({ collection: 'sources', id: own, data: { deletedAt: now() } })
      const left = await Promise.all([
        payload.count({ collection: 'place-periods', where: { id: { equals: sheet } } }),
        payload.count({ collection: 'places', where: { id: { equals: place } } }),
        payload.count({ collection: 'sources', where: { id: { equals: own } } }),
      ])
      expect(left.map(({ totalDocs }) => totalDocs)).toEqual([0, 0, 0])
    }, 60_000)

    // A sheet in the bin still names its place: erased from under it, it would come back from the bin nowhere.
    it('refuses to erase for good a place a sheet in the bin still stands on', async () => {
      const { place, sheet } = await entered('Mettmann')
      await payload.update({ collection: 'place-periods', id: sheet, data: { deletedAt: now() } })
      await payload.update({ collection: 'places', id: place, data: { deletedAt: now() } })
      await expect(
        payload.delete({ collection: 'places', id: place, trash: true })
      ).rejects.toThrow('Ce lieu est cité par 1 fiche(s) de ville : « Mettmann — 1100 »')
    }, 60_000)

    // Review SEC-001 · ARCH-001 · QUAL-001: out of the bin in the reverse order — the place, then the sheet.
    it('refuses to restore a sheet while its place is in the bin, naming the place, and restores it after the place', async () => {
      const { place, sheet } = await entered('Ratingen')
      await payload.update({ collection: 'place-periods', id: sheet, data: { deletedAt: now() } })
      await payload.update({ collection: 'places', id: place, data: { deletedAt: now() } })
      await expect(restore('place-periods', sheet)).rejects.toThrow(
        'Cette fiche cite ce qui est encore dans la corbeille : « Ratingen » (places)'
      )
      await restore('places', place)
      expect((await restore('place-periods', sheet)).deletedAt).toBeNull()
    }, 60_000)

    it('refuses to restore a sheet whose source line cites a source in the bin, read in its list of lines', async () => {
      const { own, sheet } = await entered('Velbert')
      await payload.update({ collection: 'place-periods', id: sheet, data: { deletedAt: now() } })
      await payload.update({ collection: 'sources', id: own, data: { deletedAt: now() } })
      await expect(
        payload.update({
          collection: 'place-periods',
          id: sheet,
          data: { deletedAt: null },
          trash: true,
        })
      ).rejects.toThrow('« Page de Velbert » (sources)')
    }, 60_000)

    // Review QUAL-002: the other citers — a source under an element's line, freed once the element is in the bin
    it('refuses to put in the bin a source an element’s line cites, until that element is in it', async () => {
      await expect(trashSource()).rejects.toThrow('Cette source est citée par')
      await payload.update({
        collection: 'authority-elements',
        id: element,
        data: { deletedAt: now() },
      })
      expect((await trashSource()).deletedAt).toBeTruthy()
    }, 60_000)

    // Review ARCH-002: the Wikidata id is unique in the base, the bin included.
    it('refuses to enter again a place whose twin, its Wikidata id, is in the bin, and names it', async () => {
      const first = await payload.create({
        collection: 'places',
        data: {
          name: 'Neuss',
          otherNames: [{ language: 'en', form: 'Neuss' }],
          location: [6.69, 51.2],
          wikidata: 'Q3920',
        },
      })
      await payload.update({ collection: 'places', id: first.id, data: { deletedAt: now() } })
      await expect(
        payload.create({
          collection: 'places',
          data: {
            name: 'Neuss',
            otherNames: [{ language: 'en', form: 'Neuss' }],
            location: [6.69, 51.2],
            wikidata: 'Q3920',
          },
        })
      ).rejects.toThrow('Le lieu Q3920 est dans la corbeille : « Neuss »')
    }, 60_000)
  })

  // L4: N/A — a failing database is Payload's, inside its transaction; the hooks add no I/O of their own past it.
})
