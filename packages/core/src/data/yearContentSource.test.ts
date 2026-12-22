import { afterEach, describe, expect, it, vi } from 'vitest'

import { isAssetError } from './assetError'
import { CONTENT_FORMAT_VERSION } from './contentFormat'
import { splitContent } from './yearContent'
import { createFetchYearContentSource } from './yearContentSource'

import type { ContentCity, ContentFile } from './contentFormat'
import type { HistoricalDate } from '../time/historicalDate'

const moment = (of: number) => ({
  year: of,
  month: null,
  day: null,
  calendar: null,
  circa: false,
  margin: null,
})

const at = (year: number, to?: number): HistoricalDate =>
  to === undefined
    ? { kind: 'instant', at: moment(year) }
    : { kind: 'interval', from: moment(year), to: moment(to) }

const city = (id: string, date: HistoricalDate): ContentCity => ({
  id,
  place: {
    id: `p${id}`,
    name: { fr: `Ville ${id}`, en: null },
    lon: 16.2,
    lat: 44.04,
    wikidata: null,
    existsFrom: null,
    existsTo: null,
  },
  periodName: null,
  date,
  importance: 'capital',
  reasons: [],
  testimonies: [
    {
      source: { id: '12', title: 'Povijest Hrvata', author: 'Šišić', url: null },
      where: null,
      quotation: null,
      subject: 'holder',
      holder: { name: 'Croatie', wikidata: null },
    },
  ],
  holder: null,
  person: null,
  chain: null,
  communities: [],
  showInAtlas: false,
})

const KNIN = city('1', at(1100))
const SPLIT = city('2', at(1200))
const LONG = city('3', at(1150, 1250))

const EXPORT: ContentFile = {
  version: CONTENT_FORMAT_VERSION,
  events: [],
  cities: [KNIN, SPLIT, LONG],
  territories: [{ id: 7, name: 'Croatie', wikidata: 'Q224' }],
  elements: [
    {
      id: '4',
      territory: 7,
      answersTo: 'sovereign',
      suzerain: null,
      nature: 'effective',
      date: at(1100),
      persons: [],
      lines: [],
    },
  ],
}

/**
 * Serve an export's files under `/content/`, as the atlas's server does.
 * @param content - the export
 * @param without - names not served: asked, they answer 404
 * @returns the fetch stub, to count what was asked
 */
function serve(content: ContentFile, without: readonly string[] = []) {
  const split = splitContent(content)
  const files = new Map<string, unknown>([
    ['/content/register.json', split.register],
    ['/content/sources.json', split.sources],
    ['/content/spans.json', split.spans],
    ['/content/elements.json', split.elements],
    ...split.years.map((year): [string, unknown] => [
      `/content/years/${String(year.year)}.json`,
      year,
    ]),
  ])
  for (const name of without) files.delete(name)
  const fetched = vi.fn((path: string) =>
    Promise.resolve(
      files.has(path)
        ? { ok: true, json: () => Promise.resolve(JSON.parse(JSON.stringify(files.get(path)))) }
        : { ok: false, status: 404 }
    )
  )
  vi.stubGlobal('fetch', fetched)
  return fetched
}

/**
 * What a load fails with, said as its kind.
 * @param year - the year asked
 * @returns the asset and the failure of an asset error, else what was thrown or `loaded`
 */
async function failure(year: number): Promise<unknown> {
  const error: unknown = await createFetchYearContentSource('/content/')
    .load(year)
    .then(
      () => 'loaded',
      (caught: unknown) => caught
    )
  return isAssetError(error) ? [error.asset, error.failure] : error
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('yearContentSource', () => {
  describe('happy path', () => {
    it('loads a year’s sheets, their sources written in, and the territories', async () => {
      serve(EXPORT)
      await expect(createFetchYearContentSource('/content/').load(1100)).resolves.toEqual({
        cities: [KNIN],
        territories: EXPORT.territories,
        elements: EXPORT.elements,
      })
    })
  })

  describe('variants', () => {
    it('adds the sheets over several years that cover the year', async () => {
      serve(EXPORT)
      const { cities } = await createFetchYearContentSource('/content/').load(1200)
      expect(cities).toEqual([SPLIT, LONG])
    })

    // A map drawn before any of its cities is entered: no file, no fetch of one, no failure.
    it('loads no sheet for a year the register does not list, without asking for its file', async () => {
      const fetched = serve(EXPORT)
      const { cities, territories } = await createFetchYearContentSource('/content/').load(1500)
      expect([cities, territories]).toEqual([[], EXPORT.territories])
      expect(fetched.mock.calls.map(([path]) => path)).not.toContain('/content/years/1500.json')
    })

    it('shows a sheet over several years in a year that has no file of its own', async () => {
      serve(EXPORT)
      const { cities } = await createFetchYearContentSource('/content/').load(1175)
      expect(cities).toEqual([LONG])
    })
  })

  describe('managed errors', () => {
    it('refuses a missing elements.json as a transport failure of the content', async () => {
      serve(EXPORT, ['/content/elements.json'])
      expect(await failure(1100)).toEqual(['content', 'transport'])
    })

    it('refuses a missing register as a transport failure of the content', async () => {
      serve(EXPORT, ['/content/register.json'])
      expect(await failure(1100)).toEqual(['content', 'transport'])
    })

    // The register lists the year: its file missing means the export is half written or half committed.
    it('refuses a year the register lists whose file is missing', async () => {
      serve(EXPORT, ['/content/years/1100.json'])
      expect(await failure(1100)).toEqual(['content', 'transport'])
    })

    it('refuses elements naming a territory the register lacks', async () => {
      serve({ ...EXPORT, territories: [] })
      expect(await failure(1100)).toEqual(['content', 'schema'])
    })

    it('refuses a year whose sheet names a source the sources lack', async () => {
      serve(EXPORT)
      const served = vi.mocked(fetch).getMockImplementation()
      vi.stubGlobal(
        'fetch',
        vi.fn((path: string) =>
          path === '/content/sources.json'
            ? Promise.resolve({
                ok: true,
                json: () => Promise.resolve({ version: 12, sources: [] }),
              })
            : served?.(path)
        )
      )
      expect(await failure(1100)).toEqual(['content', 'schema'])
    })
  })

  describe('unmanaged errors', () => {
    it('lets a network failure through', async () => {
      vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('offline')))
      await expect(createFetchYearContentSource('/content/').load(1100)).rejects.toThrow()
    })

    it('refuses a register that is not one', async () => {
      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue({ ok: true, json: () => Promise.resolve('<html>') })
      )
      expect(await failure(1100)).toEqual(['content', 'schema'])
    })
  })

  describe('edge cases', () => {
    it('loads an export with no city: no sheet at any year', async () => {
      serve({ ...EXPORT, cities: [] })
      const { cities } = await createFetchYearContentSource('/content/').load(1100)
      expect(cities).toEqual([])
    })
  })
})
