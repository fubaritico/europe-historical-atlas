import { afterEach, describe, expect, it, vi } from 'vitest'

import { bakeAfterSave, createBakeTexture, isAtlasYear, textureBakedOf } from './bakeTexture'
import { persistenceWords } from './persistenceWords'

import type { Notice } from './notice'

// ATLAS-598, the dev, 2026-11-29: « Générer la texture » — asked of the dev server, said from start to end.

const words = () => persistenceWords('fr')

/**
 * The gesture over a transport, and what it said.
 * @param fetchFile - the transport
 * @returns the gesture, the notices and the transport
 */
function gesture(fetchFile: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>) {
  const said: Notice[] = []
  const spy = vi.fn(fetchFile)
  const bake = createBakeTexture({
    fetchFile: spy,
    route: '/__bake',
    report: (notice) => said.push(notice),
    words,
  })
  return { bake, said, fetchFile: spy }
}

/**
 * A transport answering one JSON response.
 * @param status - its status
 * @param body - its body
 * @returns the transport
 */
const answering = (status: number, body: unknown) => () =>
  Promise.resolve(new Response(JSON.stringify(body), { status }))

afterEach(() => {
  vi.restoreAllMocks()
})

describe('createBakeTexture', () => {
  describe('happy path', () => {
    it('asks the dev server for the map’s year, says it started, then that it is done and in how long', async () => {
      const { bake, said, fetchFile } = gesture(answering(200, { year: 1200, seconds: 37.4 }))
      expect(await bake('1200')).toBe(true)
      expect(fetchFile.mock.calls).toEqual([['/__bake/1200', { method: 'POST' }]])
      expect(said.map(({ tone, topic }) => [tone, topic])).toEqual([
        ['info', 'texture'],
        ['success', 'texture'],
      ])
      expect(said[0]?.text).toBe(words().t('textureRunning', { year: '1200' }))
      expect(said[1]?.text).toBe(words().t('textureDone', { year: '1200', seconds: '37' }))
    })
  })

  describe('managed errors', () => {
    it('declines a map that is not a year of the atlas, with no request, said', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      const { bake, said, fetchFile } = gesture(answering(200, { seconds: 1 }))
      expect(await bake('1200-dessin')).toBe(false)
      expect(fetchFile).not.toHaveBeenCalled()
      expect(said).toEqual([
        {
          tone: 'warning',
          topic: 'texture',
          text: words().t('textureNotAYear', { name: '1200-dessin' }),
        },
      ])
      expect(warn).toHaveBeenCalledTimes(1)
    })

    // The server's reason is English whatever the page: on the console, never inside the sentence.
    it('raises an alarm when the server refuses, its reason on the console only', async () => {
      const error = vi.spyOn(console, 'error').mockImplementation(() => undefined)
      const { bake, said } = gesture(answering(422, { reason: 'polities.json does not read' }))
      expect(await bake('1200')).toBe(false)
      expect(said[1]).toEqual({
        tone: 'alarm',
        topic: 'texture',
        text: words().t('textureFailed', { year: '1200' }),
      })
      expect(said[1]?.text).not.toContain('polities.json')
      expect(String(error.mock.calls[0]?.[0])).toContain('polities.json does not read')
    })

    it('raises an alarm when the server is gone', async () => {
      const error = vi.spyOn(console, 'error').mockImplementation(() => undefined)
      const { bake, said } = gesture(() => Promise.reject(new TypeError('Failed to fetch')))
      expect(await bake('1200')).toBe(false)
      expect(said.map(({ tone }) => tone)).toEqual(['info', 'alarm'])
      expect(error).toHaveBeenCalledTimes(1)
    })
  })

  describe('unmanaged errors', () => {
    it('reads an answer that is not JSON as a refusal, never as done', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => undefined)
      const { bake, said } = gesture(() => Promise.resolve(new Response('<html>', { status: 200 })))
      expect(await bake('1200')).toBe(false)
      expect(said[1]?.tone).toBe('alarm')
    })
  })
})

describe('textureBakedOf', () => {
  it('reads a 200 with its time as done', () => {
    expect(textureBakedOf(200, { year: 1200, seconds: 12 })).toEqual({ kind: 'baked', seconds: 12 })
  })

  // Mutation: a 200 trusted on its status alone would say « done » for an answer that is not the endpoint's.
  it('refuses a 200 with no time, or a time that is not a number', () => {
    for (const body of [{}, null, { seconds: '12' }, { seconds: Number.NaN }])
      expect(textureBakedOf(200, body)).toEqual({
        kind: 'refused',
        reason: 'the dev server answered HTTP 200',
      })
  })

  it('answers the server’s reason for a refusal, or its status when it gives none', () => {
    expect([
      textureBakedOf(409, { reason: 'the texture of 1200 is still being generated' }),
      textureBakedOf(500, null),
    ]).toEqual([
      { kind: 'refused', reason: 'the texture of 1200 is still being generated' },
      { kind: 'refused', reason: 'the dev server answered HTTP 500' },
    ])
  })
})

describe('isAtlasYear', () => {
  it('takes a map named by its year alone', () => {
    expect(['1200', '900', '1'].map(isAtlasYear)).toEqual([true, true, true])
  })

  it('refuses a working map, a copy, an autosave, an empty name', () => {
    expect(
      ['1200-dessin', '1200.copy.2026-11-29', '1200.autosave', '', '12000', ' 1200'].map(
        isAtlasYear
      )
    ).toEqual([false, false, false, false, false, false])
  })
})

/**
 * The menu's gesture over a session whose save lands or not.
 * @param saved - whether the save lands
 * @returns how many requests went, and the order of what happened
 */
async function afterSave(saved: boolean): Promise<{ requests: number; order: string[] }> {
  const order: string[] = []
  let requests = 0
  const session = {
    save: () => {
      order.push('save')
      return Promise.resolve(saved)
    },
    map: () => '1200',
  }
  bakeAfterSave(
    () => {
      order.push('bake')
      requests += 1
      return Promise.resolve(new Response(JSON.stringify({ year: 1200, seconds: 3 })))
    },
    '/__bake',
    () => undefined,
    words
  )(session)
  await vi.waitFor(() => {
    expect(order.length).toBe(saved ? 2 : 1)
  })
  // Let a bake that should not have started show itself.
  await Promise.resolve()
  return { requests, order }
}

describe('bakeAfterSave', () => {
  // The atlas computes what is on disk: the map is written first.
  it('saves the map, then generates its texture', async () => {
    expect(await afterSave(true)).toEqual({ requests: 1, order: ['save', 'bake'] })
  })

  it('generates nothing when the save did not land', async () => {
    expect(await afterSave(false)).toEqual({ requests: 0, order: ['save'] })
  })
})
