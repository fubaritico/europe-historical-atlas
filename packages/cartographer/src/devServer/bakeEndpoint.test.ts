import { afterEach, describe, expect, it, vi } from 'vitest'

import { bakeEventOf } from '@europe-historical-atlas/core/pipeline/bakeProgress'

import { checkBakeRequest, createBakeMiddleware } from './bakeEndpoint'

import type { BakeOutcome, RunBake, StreamSink } from './bakeEndpoint'
import type { EndpointRequest } from './httpEndpoint'
import type { BakeEvent } from '@europe-historical-atlas/core/pipeline/bakeProgress'
import type { YearBakeStep } from '@europe-historical-atlas/core/pipeline/bakeProgress'

// ATLAS-598, the dev, 2026-11-29: « Générer la texture » — the atlas computes a year ahead, asked from the menu.
// CARTO-648, the dev, 2026-12-05: said as it goes, in a window, « Annuler » stopping it.

/** A request of the page's own, to bake a year. */
const request = (
  over: Partial<EndpointRequest> = {}
): Pick<EndpointRequest, 'method' | 'path' | 'host' | 'origin'> => ({
  method: 'POST',
  path: '/1200',
  host: 'localhost:5173',
  origin: 'http://localhost:5173',
  ...over,
})

/** What the answer received, and how to close its connection. */
interface Received {
  status: number
  body: string
  events: () => (BakeEvent | null)[]
  ended: Promise<void>
  closeByThePage: () => void
}

/**
 * Send a request to the middleware, as Node would.
 * @param middleware - the middleware
 * @param url - the path after the route
 * @returns what it answers
 */
function send(middleware: ReturnType<typeof createBakeMiddleware>, url = '/1200'): Received {
  let closeListener: () => void = () => undefined
  let markEnded: () => void = () => undefined
  const received: Received = {
    status: 0,
    body: '',
    events: () =>
      received.body
        .split('\n')
        .filter((line) => line !== '')
        .map(bakeEventOf),
    ended: new Promise((resolve) => (markEnded = resolve)),
    closeByThePage: () => {
      closeListener()
    },
  }
  const res: StreamSink = {
    statusCode: 0,
    writableFinished: false,
    setHeader: () => undefined,
    write: (chunk) => {
      received.body += chunk
    },
    end: (body) => {
      received.status = res.statusCode
      received.body += body ?? ''
      markEnded()
    },
    on: (_event, listener) => {
      closeListener = listener
    },
  }
  middleware(
    {
      method: 'POST',
      url,
      headers: { host: 'localhost:5173', origin: 'http://localhost:5173' },
      on: () => undefined,
    },
    res
  )
  return received
}

/**
 * A runner that announces steps, then ends as told.
 * @param steps - the steps it announces
 * @param outcome - how it ends
 * @returns the runner, a spy
 */
const running = (steps: YearBakeStep[], outcome: BakeOutcome) =>
  vi.fn<RunBake>((_year, run) => {
    for (const step of steps) run.onStep(step)
    return Promise.resolve(outcome)
  })

afterEach(() => {
  vi.restoreAllMocks()
})

describe('checkBakeRequest', () => {
  describe('happy path', () => {
    it('takes a year asked by the page of this server', () => {
      expect(checkBakeRequest(request(), null)).toEqual({ year: 1200 })
    })
  })

  describe('managed errors', () => {
    // It starts a process on the dev's machine: only the page this server served may ask.
    it('refuses a request from another origin, or with no origin', () => {
      vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      for (const over of [
        { origin: 'http://evil.example' },
        { origin: undefined },
        { host: 'evil.example' },
      ])
        expect(checkBakeRequest(request(over), null)).toMatchObject({ status: 403 })
    })

    it('refuses every method but POST', () => {
      expect(checkBakeRequest(request({ method: 'GET' }), null)).toMatchObject({ status: 405 })
    })

    // Mutation: a path handed on as it comes would put the request's own text in a command.
    it('refuses what is not a year written in digits', () => {
      vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      for (const path of ['/1200-dessin', '/1200/..', '/', '/12000', '/1200;rm', undefined])
        expect(checkBakeRequest(request({ path }), null)).toMatchObject({ status: 400 })
    })

    it('refuses a second computation while one is running, naming it', () => {
      vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      const refused = checkBakeRequest(request({ path: '/1100' }), 1200)
      expect(refused).toMatchObject({ status: 409 })
      expect('body' in refused && JSON.parse(refused.body)).toEqual({
        reason: 'the texture of 1200 is still being generated',
      })
    })
  })
})

describe('createBakeMiddleware', () => {
  describe('happy path', () => {
    it('streams each step as it starts, then the time it took, and ends the answer', async () => {
      const run = running(['names', 'overlaps'], { ok: true, seconds: 37.5 })
      const received = send(createBakeMiddleware(run))
      await received.ended
      expect([received.status, received.events()]).toEqual([
        200,
        [
          { kind: 'step', step: 'names' },
          { kind: 'step', step: 'overlaps' },
          { kind: 'done', seconds: 37.5 },
        ],
      ])
      expect(run.mock.calls[0]?.[0]).toBe(1200)
    })
  })

  describe('variants', () => {
    it('computes one year after another, once the first is done', async () => {
      const middleware = createBakeMiddleware(running([], { ok: true, seconds: 1 }))
      await send(middleware).ended
      const second = send(middleware, '/1100')
      await second.ended
      expect(second.events()).toEqual([{ kind: 'done', seconds: 1 }])
    })
  })

  describe('managed errors', () => {
    it('answers a refusal as JSON with its status, and starts nothing', async () => {
      vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      const run = running([], { ok: true, seconds: 1 })
      const received = send(createBakeMiddleware(run), '/1200-dessin')
      await received.ended
      expect([received.status, JSON.parse(received.body)]).toEqual([
        400,
        { reason: 'the map is not a year of the atlas' },
      ])
      expect(run).not.toHaveBeenCalled()
    })

    it('says the step it failed at and the command’s reason, said on the console', async () => {
      const error = vi.spyOn(console, 'error').mockImplementation(() => undefined)
      const received = send(
        createBakeMiddleware(
          running(['names', 'overlaps', 'bands'], {
            ok: false,
            reason: 'Error: a distance is broken',
            cancelled: false,
          })
        )
      )
      await received.ended
      expect(received.events().at(-1)).toEqual({
        kind: 'failed',
        step: 'bands',
        reason: 'Error: a distance is broken',
      })
      expect(error).toHaveBeenCalledTimes(1)
    })

    // The page leaving its answer is « Annuler »: the computation is told to stop, and nothing more is written.
    it('stops the computation when the page closes the answer, and writes nothing after', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      let signal: AbortSignal | null = null
      let finish: (outcome: BakeOutcome) => void = () => undefined
      const run = vi.fn<RunBake>((_year, given) => {
        signal = given.signal
        given.onStep('names')
        return new Promise((resolve) => (finish = resolve))
      })
      const received = send(createBakeMiddleware(run))
      received.closeByThePage()
      expect(signal).not.toBeNull()
      expect((signal as AbortSignal | null)?.aborted).toBe(true)
      finish({ ok: false, reason: 'stopped by the page', cancelled: true })
      await received.ended
      expect(received.events()).toEqual([{ kind: 'step', step: 'names' }])
      expect(warn).toHaveBeenCalledTimes(1)
    })

    it('refuses a second computation while one runs, and takes the next once it is over', async () => {
      vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      let finish: (outcome: BakeOutcome) => void = () => undefined
      const run = vi.fn<RunBake>(() => new Promise((resolve) => (finish = resolve)))
      const middleware = createBakeMiddleware(run)
      const first = send(middleware)
      const second = send(middleware, '/1100')
      await second.ended
      expect(second.status).toBe(409)
      finish({ ok: true, seconds: 2 })
      await first.ended
      const third = send(middleware, '/1100')
      finish({ ok: true, seconds: 3 })
      await third.ended
      expect([run.mock.calls.length, third.status]).toEqual([2, 200])
    })
  })

  describe('unmanaged errors', () => {
    // A runner that throws (pnpm missing) is said as a failure, and frees the endpoint.
    it('says a runner that could not start as a failure before any step', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => undefined)
      const run = vi
        .fn<RunBake>()
        .mockRejectedValueOnce(new Error('spawn pnpm ENOENT'))
        .mockResolvedValueOnce({ ok: true, seconds: 1 })
      const middleware = createBakeMiddleware(run)
      const failed = send(middleware)
      await failed.ended
      expect(failed.events()).toEqual([
        { kind: 'failed', step: null, reason: 'the dev server could not run the generation' },
      ])
      const next = send(middleware)
      await next.ended
      expect(next.events()).toEqual([{ kind: 'done', seconds: 1 }])
    })
  })
})
