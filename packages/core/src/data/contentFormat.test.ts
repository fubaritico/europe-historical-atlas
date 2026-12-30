import { describe, expect, it } from 'vitest'

import { CONTENT_FORMAT_VERSION, contentFileSchema } from './contentFormat'

import type { ContentEvent } from './contentFormat'

/**
 * The capture of Jerusalem, as the export writes it.
 * @param overrides - what a test changes
 * @returns the event
 */
function capture(overrides: Partial<Record<keyof ContentEvent, unknown>> = {}): unknown {
  return {
    id: '10',
    title: { fr: 'Prise de Jérusalem', en: null },
    type: { id: '1', name: { fr: 'Siège', en: 'Siege' }, icon: 'tower', colour: '#ff7a00' },
    date: {
      kind: 'instant',
      at: { year: 1099, month: null, day: null, calendar: null, circa: false, margin: null },
    },
    place: {
      id: '2',
      name: { fr: 'Jérusalem', en: null },
      lon: 35.21,
      lat: 31.77,
      wikidata: 'Q1218',
      existsFrom: null,
      existsTo: null,
    },
    actors: [{ id: '3', name: { fr: 'Godefroy', en: null }, kind: 'person', wikidata: null }],
    description: null,
    sources: [{ id: '4', title: 'Gesta Francorum', author: null, url: null }],
    wikidata: null,
    engine: 'traction-trebuchet',
    ...overrides,
  }
}

/**
 * Parse a file holding one event.
 * @param event - the event
 * @returns whether the schema accepts it
 */
function accepts(event: unknown): boolean {
  return contentFileSchema.safeParse({
    version: CONTENT_FORMAT_VERSION,
    events: [event],
    cities: [],
  }).success
}

/**
 * Rome in 1100, as the export writes it: its place written in, a reason named, a source's line.
 * @param overrides - what a test changes
 * @returns the city
 */
function rome(overrides: Record<string, unknown> = {}): unknown {
  return {
    id: '1',
    place: {
      id: '5',
      name: { fr: 'Rome', en: 'Rome' },
      lon: 12.48,
      lat: 41.89,
      wikidata: 'Q220',
      existsFrom: null,
      existsTo: null,
    },
    date: {
      kind: 'instant',
      at: { year: 1100, month: null, day: null, calendar: null, circa: true, margin: null },
    },
    importance: 'capital',
    reasons: [{ fr: 'Évêché', en: null }],
    testimonies: [
      {
        source: { id: '4', title: 'Buringh 2021', author: 'Eltjo Buringh', url: null },
        where: 'p. 12',
        quotation: null,
        subject: 'population',
        population: 35000,
      },
    ],
    holder: { name: 'Papal States', wikidata: 'Q170174' },
    person: null,
    chain: null,
    communities: [],
    periodName: null,
    showInAtlas: true,
    ...overrides,
  }
}

/**
 * Parse a file holding one city and no event.
 * @param city - the city
 * @returns whether the schema accepts it
 */
function acceptsCity(city: unknown): boolean {
  return contentFileSchema.safeParse({
    version: CONTENT_FORMAT_VERSION,
    events: [],
    cities: [city],
  }).success
}

/**
 * An export holding the county of Champagne alone, with its names in the other languages (CMS-495).
 * @param names - the names, as a file would carry them
 * @returns the file
 */
function champagneFile(names: unknown): unknown {
  return {
    version: CONTENT_FORMAT_VERSION,
    events: [],
    cities: [],
    territories: [{ id: 130, name: 'comté de Champagne', wikidata: null, names }],
  }
}

/**
 * Rome with a chain of one step, the step as a file would carry it.
 * @param step - the step
 * @returns the city
 */
function oneStep(step: unknown): unknown {
  return rome({ chain: [{ territories: [step], end: 'sovereign' }] })
}

describe('contentFileSchema — the cities at a date', () => {
  describe('happy path', () => {
    it('accepts Rome in 1100, its place written in, a reason named, a source’s line', () => {
      expect(acceptsCity(rome())).toBe(true)
    })
  })

  describe('variants', () => {
    it('accepts a line about the importance and one about a named reason', () => {
      const source = { id: '4', title: 'Buringh 2021', author: null, url: null }
      const lines = [
        { source, where: null, quotation: null, subject: 'importance', importance: 'large-city' },
        {
          source,
          where: null,
          quotation: null,
          subject: 'reason',
          reason: { fr: 'Pèlerinage', en: 'Pilgrimage' },
        },
      ]
      expect(acceptsCity(rome({ testimonies: lines }))).toBe(true)
    })

    // CMS-495: the name the place bore at the sheet's date, a form a language.
    it('accepts a city with its name of the time, in two languages', () => {
      const periodName = [
        { language: 'fr', form: 'Ancyre' },
        { language: 'en', form: 'Ancyra' },
      ]
      expect(acceptsCity(rome({ periodName }))).toBe(true)
    })

    it('refuses a name of the time with no form, an empty form, or a language it does not know', () => {
      expect(acceptsCity(rome({ periodName: [] }))).toBe(false)
      expect(acceptsCity(rome({ periodName: [{ language: 'fr', form: '' }] }))).toBe(false)
      expect(acceptsCity(rome({ periodName: [{ language: 'tlh', form: 'ʼanqara' }] }))).toBe(false)
    })

    it('refuses a city written without its name of the time, as a file of version 9 was', () => {
      const { periodName: _dropped, ...older } = rome() as Record<string, unknown>
      expect(acceptsCity(older)).toBe(false)
    })

    it('accepts a city with no reason, no line and no holder', () => {
      expect(acceptsCity(rome({ reasons: [], testimonies: [], holder: null }))).toBe(true)
    })

    it('accepts a line about the holder, quoted, and a holder with no Wikidata id', () => {
      const source = {
        id: '7',
        title: 'The History of Iceland',
        author: 'Gunnar Karlsson',
        url: null,
      }
      const line = {
        source,
        where: 'p. 82–83',
        quotation: 'By 1264, all Icelandic chieftains had sworn allegiance to the King of Norway',
        subject: 'holder',
        holder: { name: 'Icelandic Commonwealth', wikidata: 'Q62389' },
      }
      const city = rome({
        testimonies: [line],
        holder: { name: 'Norse Greenland', wikidata: null },
      })
      expect(acceptsCity(city)).toBe(true)
    })
  })

  // CARTO-591, the dev, 2026-11-28: « le CMS id pris en compte si pas de wikidata ID … partout ».
  describe('the holder’s territory number', () => {
    it('reads a holder with the number of its territory in the CMS, Wikidata or not', () => {
      expect(
        acceptsCity(rome({ holder: { name: 'comté de Juliers', wikidata: null, territory: 412 } }))
      ).toBe(true)
      expect(
        acceptsCity(rome({ holder: { name: 'Papal States', wikidata: 'Q170174', territory: 9 } }))
      ).toBe(true)
    })

    it('refuses a number that is no territory’s: 0, or not a whole number', () => {
      expect(acceptsCity(rome({ holder: { name: 'x', wikidata: null, territory: 0 } }))).toBe(false)
      expect(acceptsCity(rome({ holder: { name: 'x', wikidata: null, territory: 1.5 } }))).toBe(
        false
      )
    })
  })

  describe('the holder inferred from its district (CMS-507)', () => {
    it('reads a holder line marked as inferred, and refuses the mark set to false', () => {
      const source = { id: '4', title: 'Rouergue', author: null, url: null }
      const line = {
        source,
        where: null,
        quotation: null,
        subject: 'holder',
        holder: { name: 'x', wikidata: null },
      }
      expect(acceptsCity(rome({ testimonies: [{ ...line, byDistrict: true }] }))).toBe(true)
      expect(acceptsCity(rome({ testimonies: [{ ...line, byDistrict: false }] }))).toBe(false)
    })
  })

  describe('managed errors', () => {
    it('refuses an importance the map does not have', () => {
      expect(acceptsCity(rome({ importance: 'village' }))).toBe(false)
    })

    it('refuses a city written without its holder, as a file of version 5 was', () => {
      const { holder: _dropped, ...older } = rome() as Record<string, unknown>
      expect(acceptsCity(older)).toBe(false)
    })

    it('refuses a holder whose Wikidata id is not one', () => {
      expect(acceptsCity(rome({ holder: { name: 'Venice', wikidata: 'Venice' } }))).toBe(false)
    })

    it('refuses a line about the population without its figure', () => {
      const source = { id: '4', title: 'Buringh 2021', author: null, url: null }
      expect(
        acceptsCity(rome({ testimonies: [{ source, where: null, subject: 'population' }] }))
      ).toBe(false)
    })
  })

  describe('unmanaged errors', () => {
    it('refuses a city whose place is only an id — the export joins it, the atlas never does', () => {
      expect(acceptsCity(rome({ place: '5' }))).toBe(false)
    })
  })

  describe('edge cases', () => {
    it('refuses a file of the format before the cities: it has no list of them', () => {
      expect(
        contentFileSchema.safeParse({ version: CONTENT_FORMAT_VERSION, events: [] }).success
      ).toBe(false)
    })
  })
})

describe('contentFileSchema', () => {
  describe('happy path', () => {
    it('accepts an event with its place, actors and sources', () => {
      expect(accepts(capture())).toBe(true)
    })
  })

  describe('variants', () => {
    it('accepts an event with no place', () => {
      expect(accepts(capture({ place: null }))).toBe(true)
    })

    it('accepts an event with no engin — a battle, or a siege no period covers', () => {
      expect(accepts(capture({ engine: null }))).toBe(true)
    })

    it('accepts an interval date', () => {
      const moment = {
        year: 1096,
        month: null,
        day: null,
        calendar: null,
        circa: false,
        margin: null,
      }
      expect(
        accepts(
          capture({ date: { kind: 'interval', from: moment, to: { ...moment, year: 1099 } } })
        )
      ).toBe(true)
    })

    it('accepts a source with an address', () => {
      expect(
        accepts(
          capture({ sources: [{ id: '4', title: 'T', author: 'A', url: 'https://archive.org/x' }] })
        )
      ).toBe(true)
    })

    it('accepts a source whose address is any text — a path of the disk, a note (the dev, 2026-12-13)', () => {
      for (const url of [
        '/Volumes/Acer/cartotheque/500/italie/carte.png',
        'URL (copie de Shepherd 1911)',
      ]) {
        expect(accepts(capture({ sources: [{ id: '4', title: 'T', author: 'A', url }] }))).toBe(
          true
        )
      }
    })
  })

  describe('managed errors', () => {
    it('refuses the year 0', () => {
      const date = {
        kind: 'instant',
        at: { year: 0, month: null, day: null, calendar: null, circa: false, margin: null },
      }
      expect(accepts(capture({ date }))).toBe(false)
    })

    it('refuses a title with no French', () => {
      expect(accepts(capture({ title: { fr: '', en: 'Capture' } }))).toBe(false)
    })

    it('refuses a place whose beginning has a margin but no circa', () => {
      const existsFrom = {
        year: 1000,
        month: null,
        day: null,
        calendar: null,
        circa: false,
        margin: 5,
      }
      const place = {
        id: '2',
        name: { fr: 'X', en: null },
        lon: 0,
        lat: 0,
        wikidata: null,
        existsFrom,
        existsTo: null,
      }
      expect(accepts(capture({ place }))).toBe(false)
    })

    // CMS-391: a city says whether the atlas shows it; a file of version 6, without it, is refused.
    it('refuses a city that does not say whether the atlas shows it', () => {
      const { showInAtlas: _shown, ...without } = rome() as Record<string, unknown>
      expect(acceptsCity(without)).toBe(false)
    })

    it('accepts a city the atlas does not show', () => {
      expect(acceptsCity(rome({ showInAtlas: false }))).toBe(true)
    })

    // CMS-779: the chain of territories computed at the export, every reading kept.
    it('accepts a city with its chain, two readings, one stopping for want of an element', () => {
      const chain = [
        {
          territories: [
            { territory: 1, name: 'comté de Nantes', wikidata: 'Q1', via: null },
            { territory: 2, name: 'duché de Bretagne', wikidata: 'Q2', via: '12' },
          ],
          end: 'sovereign',
        },
        {
          territories: [{ territory: 1, name: 'comté de Nantes', wikidata: null, via: null }],
          end: 'unknown',
        },
      ]
      expect(acceptsCity(rome({ chain }))).toBe(true)
    })

    it('refuses a chain with no reading, or a reading with no territory, or an end it does not know', () => {
      const step = { territory: 1, name: 'X', wikidata: null, via: null }
      expect(acceptsCity(rome({ chain: [] }))).toBe(false)
      expect(acceptsCity(rome({ chain: [{ territories: [], end: 'unknown' }] }))).toBe(false)
      expect(acceptsCity(rome({ chain: [{ territories: [step], end: 'maybe' }] }))).toBe(false)
    })

    it('refuses a step with no territory number, or without the element it came by', () => {
      expect(acceptsCity(oneStep({ name: 'X', wikidata: null, via: null }))).toBe(false)
      expect(acceptsCity(oneStep({ territory: 1, name: 'X', wikidata: null }))).toBe(false)
    })

    // CMS-779: the person holding the city, a bonus beside the territory it is under.
    it('accepts a city with its person, and refuses a city of version 10, written without one', () => {
      expect(acceptsCity(rome({ person: { name: 'Pascal II', wikidata: 'Q1' } }))).toBe(true)
      const { person: _dropped, ...older } = rome() as Record<string, unknown>
      expect(acceptsCity(older)).toBe(false)
    })

    // CMS-433: a city carries its religious communities; a file of version 7, without them, is refused.
    it('accepts a community named by a line about it, its weight supposed', () => {
      const catholics = { fr: 'catholique', en: null }
      const toledo = rome({
        testimonies: [
          {
            source: { id: '4', title: 'Buringh 2021', author: 'Eltjo Buringh', url: null },
            where: null,
            quotation: 'the Christians of the city',
            subject: 'community',
            confession: catholics,
          },
        ],
        communities: [{ confession: catholics, weight: 'dominant', weightAttested: false }],
      })

      expect(acceptsCity(toledo)).toBe(true)
    })

    it('refuses a city that carries no communities, and a weight the atlas does not know', () => {
      const { communities: _none, ...without } = rome() as Record<string, unknown>
      const majority = [
        { confession: { fr: 'juive', en: null }, weight: 'majority', weightAttested: true },
      ]

      expect([acceptsCity(without), acceptsCity(rome({ communities: majority }))]).toEqual([
        false,
        false,
      ])
    })

    it('refuses an unknown version, the earlier ones included', () => {
      for (const version of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12])
        expect(contentFileSchema.safeParse({ version, events: [], cities: [] }).success).toBe(false)
    })

    it('refuses an engin it does not know — the catapult among them', () => {
      expect(accepts(capture({ engine: 'catapult' }))).toBe(false)
    })

    it('refuses an event with no engine key, the version 2 shape', () => {
      const { engine: _engine, ...withoutEngine } = capture() as Record<string, unknown>
      expect(accepts(withoutEngine)).toBe(false)
    })

    it('refuses an event type with an icon it does not know', () => {
      const type = { id: '1', name: { fr: 'Siège', en: null }, icon: 'catapult', colour: '#ff7a00' }
      expect(accepts(capture({ type }))).toBe(false)
    })

    it('refuses an event type with no colour, the version 3 shape', () => {
      const type = { id: '1', name: { fr: 'Siège', en: null }, icon: 'tower' }
      expect(accepts(capture({ type }))).toBe(false)
    })

    it('refuses an event type whose colour is not a #rrggbb colour', () => {
      for (const colour of ['red', '#e31', '#E3170A', 'e3170a'])
        expect(
          accepts(
            capture({ type: { id: '1', name: { fr: 'Siège', en: null }, icon: 'tower', colour } })
          )
        ).toBe(false)
    })

    it('refuses an event type with no icon', () => {
      const type = { id: '1', name: { fr: 'Siège', en: null }, colour: '#ff7a00' }
      expect(accepts(capture({ type }))).toBe(false)
    })
  })

  describe('unmanaged errors', () => {
    it('refuses an unknown key', () => {
      expect(accepts({ ...(capture() as object), colour: '#fff' })).toBe(false)
    })

    it('refuses a malformed Wikidata id', () => {
      expect(accepts(capture({ wikidata: 'Jerusalem' }))).toBe(false)
    })
  })

  describe('edge cases', () => {
    it('refuses a latitude past the pole', () => {
      const place = {
        id: '2',
        name: { fr: 'X', en: null },
        lon: 0,
        lat: 91,
        wikidata: null,
        existsFrom: null,
        existsTo: null,
      }
      expect(accepts(capture({ place }))).toBe(false)
    })

    it('refuses an actor that is neither a person nor a house', () => {
      expect(
        accepts(
          capture({
            actors: [{ id: '3', name: { fr: 'X', en: null }, kind: 'tribe', wikidata: null }],
          })
        )
      ).toBe(false)
    })

    it('says why a refused date is refused', () => {
      const date = {
        kind: 'interval',
        from: { year: 1100, month: null, day: null, calendar: null, circa: false, margin: null },
        to: { year: 1090, month: null, day: null, calendar: null, circa: false, margin: null },
      }
      const result = contentFileSchema.safeParse({
        version: CONTENT_FORMAT_VERSION,
        events: [capture({ date })],
        cities: [],
      })
      expect(result.error?.issues[0]?.message).toBe('the interval ends before it begins')
    })
  })
})

/**
 * Read a file holding one territory.
 * @param territory - the territory, as an export writes it
 * @returns whether the file is accepted
 */
function acceptsTerritory(territory: unknown): boolean {
  return contentFileSchema.safeParse({
    version: CONTENT_FORMAT_VERSION,
    events: [],
    cities: [],
    territories: [territory],
  }).success
}

// CARTO-488: a territory carries its kind and the years it exists between, for the territory's form to propose.
describe('contentFileSchema — a territory’s kind and years', () => {
  it('reads a territory with its kind and its years', () => {
    expect(
      acceptsTerritory({
        id: 372,
        name: 'Jablé',
        wikidata: null,
        kind: 'emirate',
        existsFrom: 1081,
        existsTo: null,
      })
    ).toBe(true)
  })

  // CMS-495: one name a language, beside the French one.
  it('reads a territory with its names in the other languages, and refuses a language it does not know', () => {
    expect(
      contentFileSchema.safeParse(champagneFile([{ language: 'en', form: 'County of Champagne' }]))
        .success
    ).toBe(true)
    expect(contentFileSchema.safeParse(champagneFile([])).success).toBe(true)
    expect(
      contentFileSchema.safeParse(champagneFile([{ language: 'tlh', form: 'x' }])).success
    ).toBe(false)
  })

  it('still reads a territory of an export written before them', () => {
    expect(acceptsTerritory({ id: 372, name: 'Jablé', wikidata: null })).toBe(true)
  })

  it('refuses a year that is no whole number, and an empty kind', () => {
    expect(acceptsTerritory({ id: 372, name: 'Jablé', wikidata: null, existsFrom: 1081.5 })).toBe(
      false
    )
    expect(acceptsTerritory({ id: 372, name: 'Jablé', wikidata: null, existsFrom: '1081' })).toBe(
      false
    )
    expect(acceptsTerritory({ id: 372, name: 'Jablé', wikidata: null, kind: '' })).toBe(false)
  })
})

/**
 * Parse a file holding Rome with a chain of one step.
 * @param fields - what the step says beyond its territory, name and Wikidata id
 * @returns whether the schema accepts it
 */
function acceptsChainStep(fields: Record<string, unknown>): boolean {
  const step = { territory: 3, name: 'comté de Nantes', wikidata: null, via: null, ...fields }
  return acceptsCity(rome({ chain: [{ territories: [step], end: 'sovereign' }] }))
}

// CARTO-491: a step of a city's chain carries the kind of its territory — its rank.
describe('contentFileSchema — the kind of a chain step’s territory', () => {
  it('reads a chain step with its kind, and still one without', () => {
    expect(acceptsChainStep({ kind: 'county' })).toBe(true)
    expect(acceptsChainStep({})).toBe(true)
  })

  it('refuses an empty kind, and a kind that is no text', () => {
    expect(acceptsChainStep({ kind: '' })).toBe(false)
    expect(acceptsChainStep({ kind: 3 })).toBe(false)
  })
})
