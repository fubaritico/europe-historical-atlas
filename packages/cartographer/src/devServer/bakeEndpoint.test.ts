import { afterEach, describe, expect, it, vi } from 'vitest'

import { bakeFailureReason, createBakeHandler, createBakeMiddleware } from './bakeEndpoint'

import type { BakeOutcome, RunBake } from './bakeEndpoint'
import type { EndpointRequest } from './httpEndpoint'

// ATLAS-598, the dev, 2026-11-29: « Générer la texture » — the atlas computes a year ahead, asked from the menu.

/** A request of the page's own, to bake a year. */
const request = (over: Partial<EndpointRequest> = {}): EndpointRequest => ({
  method: 'POST',
  path: '/1200',
  host: 'localhost:5173',
  origin: 'http://localhost:5173',
  body: '',
  ...over,
})

/** A runner that answers at once. */
const running = (outcome: BakeOutcome) => vi.fn<RunBake>(() => Promise.resolve(outcome))

afterEach(() => {
  vi.restoreAllMocks()
})

describe('createBakeHandler', () => {
  describe('happy path', () => {
    it('has the year computed and answers the time it took', async () => {
      const run = running({ ok: true, seconds: 37.5 })
      const response = await createBakeHandler(run)(request())
      expect([run.mock.calls, response.status, JSON.parse(response.body)]).toEqual([
        [[1200]],
        200,
        { year: 1200, seconds: 37.5 },
      ])
    })
  })

  describe('variants', () => {
    it('computes one year after another, once the first is done', async () => {
      const handle = createBakeHandler(running({ ok: true, seconds: 1 }))
      await handle(request())
      expect((await handle(request({ path: '/1100' }))).status).toBe(200)
    })
  })

  describe('managed errors', () => {
    // It starts a process on the dev's machine: only the page this server served may ask.
    it('refuses a request from another origin, or with no origin, and starts nothing', async () => {
      vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      const run = running({ ok: true, seconds: 1 })
      const handle = createBakeHandler(run)
      for (const over of [
        { origin: 'http://evil.example' },
        { origin: undefined },
        { host: 'evil.example' },
      ])
        expect((await handle(request(over))).status).toBe(403)
      expect(run).not.toHaveBeenCalled()
    })

    it('refuses every method but POST', async () => {
      const run = running({ ok: true, seconds: 1 })
      expect((await createBakeHandler(run)(request({ method: 'GET' }))).status).toBe(405)
      expect(run).not.toHaveBeenCalled()
    })

    // Mutation: a path handed on as it comes would put the request's own text in a command.
    it('refuses what is not a year written in digits, and starts nothing', async () => {
      vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      const run = running({ ok: true, seconds: 1 })
      const handle = createBakeHandler(run)
      for (const path of ['/1200-dessin', '/1200/..', '/', '/12000', '/1200;rm', undefined])
        expect((await handle(request({ path }))).status).toBe(400)
      expect(run).not.toHaveBeenCalled()
    })

    it('refuses a second computation while one is running, naming it', async () => {
      vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      let finish: (outcome: BakeOutcome) => void = () => undefined
      const run = vi.fn<RunBake>(() => new Promise((resolve) => (finish = resolve)))
      const handle = createBakeHandler(run)
      const first = handle(request())
      const second = await handle(request({ path: '/1100' }))
      expect([second.status, JSON.parse(second.body)]).toEqual([
        409,
        { reason: 'the texture of 1200 is still being generated' },
      ])
      finish({ ok: true, seconds: 2 })
      expect((await first).status).toBe(200)
      expect(run).toHaveBeenCalledTimes(1)
    })

    it('answers the command’s own reason when it ended badly, said on the console', async () => {
      const error = vi.spyOn(console, 'error').mockImplementation(() => undefined)
      const response = await createBakeHandler(
        running({ ok: false, reason: 'bake:year — "1250" is not a year of the manifest (1100)' })
      )(request({ path: '/1250' }))
      expect([response.status, JSON.parse(response.body)]).toEqual([
        422,
        { reason: 'bake:year — "1250" is not a year of the manifest (1100)' },
      ])
      expect(error).toHaveBeenCalledTimes(1)
    })
  })

  describe('unmanaged errors', () => {
    // A runner that throws frees the endpoint: the next request is not told a year is still running.
    it('lets a runner’s failure through, and takes the next request', async () => {
      const run = vi
        .fn<RunBake>()
        .mockRejectedValueOnce(new Error('spawn pnpm ENOENT'))
        .mockResolvedValueOnce({ ok: true, seconds: 1 })
      const handle = createBakeHandler(run)
      await expect(handle(request())).rejects.toThrow('spawn pnpm ENOENT')
      expect((await handle(request())).status).toBe(200)
    })
  })
})

describe('createBakeMiddleware', () => {
  it('answers 500 with its own sentence when the runner fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const middleware = createBakeMiddleware(() => Promise.reject(new Error('boom')))
    const listeners = new Map<string, (chunk?: Uint8Array) => void>()
    const sent = await new Promise<{ status: number; body: string }>((resolve) => {
      const res = {
        statusCode: 0,
        setHeader: () => undefined,
        end(body?: string) {
          resolve({ status: res.statusCode, body: body ?? '' })
        },
      }
      middleware(
        {
          method: 'POST',
          url: '/1200',
          headers: { host: 'localhost:5173', origin: 'http://localhost:5173' },
          on: (event, listener) => listeners.set(event, listener),
        },
        res
      )
      listeners.get('end')?.()
    })
    expect([sent.status, JSON.parse(sent.body)]).toEqual([
      500,
      { reason: 'the texture could not be generated by the dev server' },
    ])
  })
})

describe('bakeFailureReason', () => {
  it('answers the last line the command said', () => {
    expect(bakeFailureReason('a warning\n\nError: polities.json does not read\n  \n', 1)).toBe(
      'Error: polities.json does not read'
    )
  })

  it('answers the exit code of a command that said nothing', () => {
    expect([bakeFailureReason('', 1), bakeFailureReason(' \n', null)]).toEqual([
      'the command ended with code 1',
      'the command ended with code null',
    ])
  })
})
