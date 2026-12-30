import { describe, expect, it, vi } from 'vitest'

import { createCmsSyncClient, syncAnswerOf, syncListAnswerOf } from './cmsSync'

import type { SyncTerritory } from '@europe-historical-atlas/core/data/territorySync'
import type { FetchLike } from '@europe-historical-atlas/core/utils/fetchWithin'

/** The Kingdom of Sicily, as the dev server answers it. */
const SICILY: SyncTerritory = {
  id: 2,
  name: 'royaume de Sicile',
  shortName: 'Sicile',
  nameEn: null,
  shortNameEn: null,
  kind: 'kingdom',
  wikidata: 'Q188586',
  existsFrom: 1130,
  existsTo: 1816,
  colour: '#0768f0',
  suzerain: null,
  suzerainName: null,
}

describe('createCmsSyncClient', () => {
  it('reads and writes a territory under the territories’ route', async () => {
    const fetchFile = vi.fn<FetchLike>(() => Promise.resolve(Response.json({ territory: SICILY })))
    const port = createCmsSyncClient('/__cms/territories', fetchFile)
    expect(await port.read(2, 1500)).toEqual({ kind: 'read', territory: SICILY })
    await port.write(2, { year: 1500, map: '1500', values: {}, above: [] })
    expect(fetchFile.mock.calls.map(([url, init]) => [url, init?.method])).toEqual([
      ['/__cms/territories/2/sync?year=1500', undefined],
      ['/__cms/territories/2/sync', 'POST'],
    ])
  })
})

describe('syncListAnswerOf', () => {
  it('reads every territory, and says why it could not', async () => {
    const fetchFile = vi.fn<FetchLike>(() =>
      Promise.resolve(Response.json({ territories: [SICILY] }))
    )
    const port = createCmsSyncClient('/__cms/territories', fetchFile)
    expect(await port.readAll(1500)).toEqual({ kind: 'read', territories: [SICILY] })
    expect(fetchFile.mock.calls[0]?.[0]).toBe('/__cms/territories/sync?year=1500')
    expect(syncListAnswerOf(503, {})).toEqual({ kind: 'offline' })
    expect(syncListAnswerOf(200, { territories: 'x' })).toMatchObject({ kind: 'refused' })
  })
})

describe('syncAnswerOf', () => {
  it.each([
    [503, {}, { kind: 'offline' }],
    [401, {}, { kind: 'signedOut' }],
    [502, { reason: 'Nom requis' }, { kind: 'refused', reason: 'Nom requis' }],
    [200, {}, { kind: 'refused', reason: 'the dev server answered a malformed territory' }],
    [500, null, { kind: 'refused', reason: 'the dev server answered HTTP 500' }],
  ])('%i', (status, body, answer) => {
    expect(syncAnswerOf(status, body)).toEqual(answer)
  })
})
