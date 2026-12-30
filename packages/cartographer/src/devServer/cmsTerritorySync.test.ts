import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { CmsRefusalError } from './cmsTerritories'
import { handleTerritoryRequest } from './cmsTerritoryEndpoint'
import { createCmsTerritorySync, syncRouteOf } from './cmsTerritorySync'

import type { CmsTerritories } from './cmsTerritories'
import type { EndpointRequest } from './httpEndpoint'
import type { SyncTerritory } from '@europe-historical-atlas/core/data/territorySync'
import type { FetchLike } from '@europe-historical-atlas/core/utils/fetchWithin'

/** The Calabria Citra, as the CMS's route answers it. */
const CALABRIA: SyncTerritory = {
  id: 513,
  name: 'Calabre citérieure',
  shortName: null,
  nameEn: null,
  shortNameEn: null,
  kind: 'duchy',
  wikidata: null,
  existsFrom: null,
  existsTo: null,
  colour: null,
  suzerain: 2,
  suzerainName: 'royaume de Sicile',
}

/** What the page asks to write. */
const ASKED = { year: 1500, map: '1500', values: { colour: '#0768f0' }, above: [] }

/** The listing and the creation, not asked here. */
const NO_TERRITORIES: CmsTerritories = { findByWikidata: vi.fn(), create: vi.fn(), list: vi.fn() }

/**
 * A request of the page.
 * @param fields - what to change
 * @returns the request
 */
function request(fields: Partial<EndpointRequest> = {}): EndpointRequest {
  return {
    method: 'POST',
    path: '/513/sync',
    host: 'localhost:5174',
    origin: 'http://localhost:5174',
    cookie: 'payload-token=session-token',
    body: JSON.stringify(ASKED),
    ...fields,
  }
}

/**
 * A CMS that answers every request the same.
 * @param payload - its JSON
 * @param status - its status
 * @returns the stand-in
 */
function cmsAnswering(payload: unknown, status = 200) {
  return vi.fn<FetchLike>(() => Promise.resolve(Response.json(payload, { status })))
}

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => undefined)
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('the synchronisation’s endpoint', () => {
  it('reads a territory in the map’s year, with the session', async () => {
    const fetchFile = cmsAnswering(CALABRIA)
    const answered = await handleTerritoryRequest(
      request({ method: 'GET', path: '/513/sync?year=1500', body: '' }),
      NO_TERRITORIES,
      createCmsTerritorySync('http://127.0.0.1:3100/', fetchFile)
    )
    expect(answered.status).toBe(200)
    expect(JSON.parse(answered.body)).toEqual({ territory: CALABRIA })
    const [url, init] = fetchFile.mock.calls[0] ?? []
    expect(url).toBe('http://127.0.0.1:3100/api/territories/513/sync?year=1500')
    expect(new Headers(init?.headers).get('Authorization')).toBe('JWT session-token')
  })

  // CARTO-842: a whole map
  it('reads every territory in the map’s year, and writes none without its number', async () => {
    const fetchFile = cmsAnswering({ territories: [CALABRIA] })
    const sync = createCmsTerritorySync('http://127.0.0.1:3100', fetchFile)
    const asked = request({ method: 'GET', path: '/sync?year=1500', body: '' })
    const answered = await handleTerritoryRequest(asked, NO_TERRITORIES, sync)
    expect(JSON.parse(answered.body)).toEqual({ territories: [CALABRIA] })
    expect(fetchFile.mock.calls[0]?.[0]).toBe(
      'http://127.0.0.1:3100/api/territories/sync?year=1500'
    )
    const write = await handleTerritoryRequest(request({ path: '/sync' }), NO_TERRITORIES, sync)
    expect(write.status).toBe(400)
    const malformed = createCmsTerritorySync('x', cmsAnswering({ territories: [{ id: 'x' }] }))
    await expect(malformed.readAll('t', 1500)).rejects.toThrow(CmsRefusalError)
  })

  it('writes what the page asks, and answers the territory again', async () => {
    const fetchFile = cmsAnswering(CALABRIA)
    const sync = createCmsTerritorySync('http://127.0.0.1:3100', fetchFile)
    expect((await handleTerritoryRequest(request(), NO_TERRITORIES, sync)).status).toBe(200)
    expect(fetchFile.mock.calls[0]?.[1]?.body).toBe(JSON.stringify(ASKED))
  })

  it('hands back the CMS’s refusal, and refuses an answer that is no territory', async () => {
    const refused = createCmsTerritorySync('x', cmsAnswering({ errors: [{ message: 'Non' }] }, 400))
    expect(await handleTerritoryRequest(request(), NO_TERRITORIES, refused)).toEqual({
      status: 502,
      body: '{"reason":"Non"}',
    })
    const malformed = createCmsTerritorySync('x', cmsAnswering({ id: 'x' }))
    await expect(malformed.read('t', 1, 1500)).rejects.toThrow(CmsRefusalError)
  })

  it('asks the CMS nothing for a request it cannot read, or from another page', async () => {
    const fetchFile = cmsAnswering(CALABRIA)
    const sync = createCmsTerritorySync('x', fetchFile)
    const status = async (fields: Partial<EndpointRequest>) =>
      (await handleTerritoryRequest(request(fields), NO_TERRITORIES, sync)).status
    expect(await status({ body: '{' })).toBe(400)
    expect(await status({ body: '{"year":1500}' })).toBe(400)
    expect(await status({ method: 'GET' })).toBe(400)
    expect(await status({ origin: 'http://evil.example' })).toBe(403)
    expect(await status({ cookie: undefined })).toBe(401)
    expect(fetchFile).not.toHaveBeenCalled()
  })
})

describe('syncRouteOf', () => {
  it.each([
    ['/513/sync?year=1500', { id: 513, year: 1500 }],
    ['/513/sync?year=-100', { id: 513, year: -100 }],
    ['/513/sync', { id: 513, year: null }],
    ['/sync?year=1500', { id: null, year: 1500 }],
    ['/', null],
    ['/513/sync/../users', null],
    [undefined, null],
  ])('%s', (path, route) => {
    expect(syncRouteOf(path)).toEqual(route)
  })
})
