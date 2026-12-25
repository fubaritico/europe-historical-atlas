import { describe, expect, it, vi } from 'vitest'

import { readTerritory } from './territoryWikidataEndpoints'
import { readTerritoryEntity, spanInDescription } from './wikidataTerritory'

import type { LookupRequest } from './placeEndpoints'

const text = (value: string) => ({ value })
const day = (time: string) => ({
  rank: 'normal',
  mainsnak: {
    datavalue: {
      value: { time, precision: 11, calendarmodel: 'http://www.wikidata.org/entity/Q1985786' },
    },
  },
})
const answerOf = (item: { id: string }) => ({ entities: { [item.id]: item } })

/** The two kingdoms of Poland as Wikidata gave them on 2026-12-25, reduced to what is read. */
const JAGIELLON = answerOf({
  id: 'Q1649871',
  labels: { fr: text('Royaume de Pologne'), en: text('Kingdom of Poland') },
  descriptions: { fr: text('État polonais sous les Jagellons, de 1385 à 1569') },
  claims: { P571: [day('+1386-03-04T00:00:00Z')], P576: [day('+1569-07-01T00:00:00Z')] },
  sitelinks: { frwiki: { title: 'Royaume de Pologne (1385-1569)' } },
} as { id: string })
const CONFEDERAL = answerOf({
  id: 'Q108123465',
  labels: { en: text('Kingdom of Poland') },
  descriptions: { en: text('1300–1320 confederal kingdom in Central Europe') },
  claims: {},
  sitelinks: { enwiki: { title: 'Kingdom of Poland (1300–1320)' } },
} as { id: string })

const request = (over: Partial<LookupRequest> = {}): LookupRequest => ({
  user: { id: 1 } as unknown as LookupRequest['user'],
  query: {},
  routeParams: { id: 'Q1649871' },
  ...over,
})
const answering = (body: unknown) =>
  vi.fn().mockResolvedValue({ ok: true, status: 200, json: () => Promise.resolve(body) })

describe('readTerritoryEntity', () => {
  it('reads the name, the description, the dates and the article', () => {
    expect(readTerritoryEntity(JAGIELLON)).toMatchObject({
      wikidata: 'Q1649871',
      name: 'Royaume de Pologne',
      description: 'État polonais sous les Jagellons, de 1385 à 1569',
      existsFrom: { year: 1386, month: 3, day: 4, calendar: 'julian' },
      existsTo: { year: 1569 },
      datedByDescription: false,
      wikipedia: {
        fr: 'https://fr.wikipedia.org/wiki/Royaume_de_Pologne_(1385-1569)',
        en: null,
      },
    })
  })

  it('reads English where there is no French, and never proposes it as the French name', () => {
    expect(readTerritoryEntity(CONFEDERAL)).toMatchObject({
      name: null,
      label: 'Kingdom of Poland',
      description: '1300–1320 confederal kingdom in Central Europe',
      existsFrom: { year: 1300, month: null },
      existsTo: { year: 1320, month: null },
      datedByDescription: true,
    })
  })

  it('reads an item that says nothing', () => {
    expect(readTerritoryEntity(answerOf({ id: 'Q1' }))).toEqual({
      wikidata: 'Q1',
      name: null,
      label: null,
      description: null,
      existsFrom: null,
      existsTo: null,
      datedByDescription: false,
      vassalState: false,
      notASubject: null,
      wikipedia: { fr: null, en: null },
    })
  })
})

const kind = (id: string, rank = 'normal') => ({
  rank,
  mainsnak: { datavalue: { value: { id } } },
})

const read = (...kinds: unknown[]) =>
  readTerritoryEntity(answerOf({ id: 'Q1', claims: { P31: kinds } } as { id: string }))

describe('readTerritoryEntity — what the item is', () => {
  it('says a person is no territory, and a vassal state is one', () => {
    expect(read(kind('Q5')).notASubject).toBe('person')
    expect(read(kind('Q1371288'))).toMatchObject({ vassalState: true, notASubject: null })
  })

  it('does not read a deprecated statement', () => {
    expect(read(kind('Q5', 'deprecated')).notASubject).toBeNull()
  })
})

describe('spanInDescription', () => {
  it.each([
    ['1300–1320 confederal kingdom', [1300, 1320]],
    ['Pologne morcelée, de 1138 à 1320', [1138, 1320]],
    ['État autonome (1916-1918)', [1916, 1918]],
    ['former kingdom from 987 to 1328', [987, 1328]],
  ])('reads %s', (description, years) => {
    const span = spanInDescription(description)
    expect([span?.from.year, span?.to.year]).toEqual(years)
  })

  it.each([
    'Pologne annexée à la Russie après 1815',
    'royaume (1025-1138, 1320-1385)',
    'de 1320 à 1300',
    '',
    null,
  ])('reads no span in %s', (description) => {
    expect(spanInDescription(description)).toBeNull()
  })
})

describe('readTerritory — the route', () => {
  it('answers the territory', async () => {
    const response = await readTerritory(request(), answering(JAGIELLON))
    expect(await response.json()).toMatchObject({ wikidata: 'Q1649871' })
  })

  it.each([
    ['a visitor not signed in', { user: null }, 401],
    ['a malformed id', { routeParams: { id: 'Pologne' } }, 400],
  ])('refuses %s without asking Wikidata', async (_who, over, status) => {
    const fetchFile = answering(JAGIELLON)
    const response = await readTerritory(request(over), fetchFile)
    expect([response.status, fetchFile.mock.calls.length]).toEqual([status, 0])
  })
})
