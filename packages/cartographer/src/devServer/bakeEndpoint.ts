import { bakeEventLine } from '@europe-historical-atlas/core/pipeline/bakeProgress'

import { LOG_TAG, answer, headerOf, isSameMachineRequest } from './httpEndpoint'

import type { BodyStream, EndpointRequest, EndpointResponse, ResponseSink } from './httpEndpoint'
import type { BakeEvent } from '@europe-historical-atlas/core/pipeline/bakeProgress'
import type { YearBakeStep } from '@europe-historical-atlas/core/pipeline/bakeProgress'

/**
 * The dev server's « Générer la texture » endpoint (ATLAS-598, the dev, 2026-11-29: *"everything that can be put before
 * and not computed on the fly must be done before, to be called, and loaded"*; *"we can add « Générer la texture » to
 * the menus"*) — `POST /__bake/<year>` has the atlas compute that year's names, its overlaps, the year settled with its
 * tribes (`year.ready.bin`) and its countries painted as image tiles once, into the folder its dev server serves (the
 * atlas's `bake:year`), so the atlas opens the year without computing them.
 *
 * **Said as it goes** (CARTO-648, the dev, 2026-12-05: a window says what is being done, « Annuler » stops it): the
 * answer is a stream, one event a line (`core/pipeline/bakeProgress`) — each step as it starts, then the end. **The page leaving the
 * answer stops the computation**: « Annuler » closes the request, and so does a tab closed or reloaded.
 *
 * **Why the dev server.** The computation is the atlas's own, in Node, some forty seconds for 1300; the page only asks
 * for it and waits for the answer. Online there is no such gesture: the site's build computes every year.
 *
 * **What it refuses, because it starts a process on the dev's machine**: only a `POST`, only from a page this server
 * served on this very machine (`isSameMachineRequest`), only a year written in digits — the one thing of the request
 * that reaches the command — and only one computation at a time.
 *
 * **Every refusal is said** (`rules/error-handling.md`): on the server's console, and in the answer the page shows.
 */

/** What a computation comes to. */
export type BakeOutcome =
  /** Done: how long it took. */
  | { readonly ok: true; readonly seconds: number }
  /** Not done: why, in the command's own words — and whether it was stopped because the page asked it to. */
  | { readonly ok: false; readonly reason: string; readonly cancelled: boolean }

/** What a computation is handed. */
export interface BakeRun {
  /** Told each step as it starts. */
  readonly onStep: (step: YearBakeStep) => void
  /** Aborted when the page leaves the answer: the computation stops. */
  readonly signal: AbortSignal
}

/** Has the atlas compute a year ahead — a process, started by the composition root. */
export type RunBake = (year: number, run: BakeRun) => Promise<BakeOutcome>

/** A Node response the events are streamed into. */
export interface StreamSink extends ResponseSink {
  /** Send part of the body, keeping the answer open. */
  write: (chunk: string) => unknown
  /** Listen to the connection closing — the page gone, or the answer ended. */
  on: (event: 'close', listener: () => void) => unknown
  /** Whether the whole answer was sent: a close before it is the page leaving. */
  readonly writableFinished: boolean
}

/** The path of a year: a slash and one to four digits, nothing else. */
const YEAR_PATH = /^\/(\d{1,4})$/

/**
 * Check a request before anything is computed.
 * @param request - the request
 * @param running - the year being computed, or `null`
 * @returns the year to compute, or the refusal to answer
 */
export function checkBakeRequest(
  request: Pick<EndpointRequest, 'method' | 'path' | 'host' | 'origin'>,
  running: number | null
): { readonly year: number } | EndpointResponse {
  if (!isSameMachineRequest(request.host, request.origin)) {
    console.warn(`${LOG_TAG} refused a bake from another origin: ${String(request.origin)}`)
    return answer(403, { reason: 'only a page of this server, on this machine, may ask for it' })
  }
  if (request.method !== 'POST') return answer(405, { reason: 'only POST computes a year' })
  const match = YEAR_PATH.exec(request.path ?? '')
  if (match === null) {
    console.warn(`${LOG_TAG} refused a bake: "${String(request.path)}" is not a year`)
    return answer(400, { reason: 'the map is not a year of the atlas' })
  }
  const year = Number(match[1])
  if (running !== null) {
    console.warn(`${LOG_TAG} refused a bake of ${String(year)}: ${String(running)} is running`)
    return answer(409, { reason: `the texture of ${String(running)} is still being generated` })
  }
  return { year }
}

/**
 * Compute a year, streaming what happens into the answer, and end the answer.
 * @param year - the year
 * @param run - has the atlas compute it
 * @param res - the answer
 * @param release - frees the endpoint for the next computation — before the answer ends, so a page told « done » may
 *   ask again at once
 * @returns a promise settled once the answer is ended
 */
async function streamBake(
  year: number,
  run: RunBake,
  res: StreamSink,
  release: () => void
): Promise<void> {
  const controller = new AbortController()
  res.on('close', () => {
    // A close before the answer was ended is the page leaving it: « Annuler », or the tab gone.
    if (!res.writableFinished) controller.abort()
  })
  res.statusCode = 200
  res.setHeader('content-type', 'application/x-ndjson')
  res.setHeader('cache-control', 'no-store')
  let step: YearBakeStep | null = null
  const say = (event: BakeEvent): void => {
    if (!controller.signal.aborted) res.write(bakeEventLine(event))
  }
  try {
    const outcome = await run(year, {
      onStep: (next) => {
        step = next
        say({ kind: 'step', step: next })
      },
      signal: controller.signal,
    })
    if (outcome.ok) say({ kind: 'done', seconds: outcome.seconds })
    else if (outcome.cancelled)
      console.warn(`${LOG_TAG} the bake of ${String(year)} was stopped by the page`)
    else {
      console.error(`${LOG_TAG} the bake of ${String(year)} failed: ${outcome.reason}`)
      say({ kind: 'failed', step, reason: outcome.reason })
    }
  } catch (error: unknown) {
    // The command could not even be started (pnpm missing, say): said as a failure before any step.
    console.error(`${LOG_TAG} the bake of ${String(year)} could not run`, error)
    say({ kind: 'failed', step, reason: 'the dev server could not run the generation' })
  } finally {
    release()
    res.end()
  }
}

/**
 * The endpoint's middleware, one computation at a time.
 * @param run - has the atlas compute a year
 * @returns the middleware
 */
export function createBakeMiddleware(run: RunBake): (req: BodyStream, res: StreamSink) => void {
  let running: number | null = null
  return (req, res) => {
    // The request carries no body; its stream is drained so the connection is not held.
    req.on('data', () => undefined)
    const checked = checkBakeRequest(
      {
        method: req.method,
        path: req.url,
        host: headerOf(req.headers.host),
        origin: headerOf(req.headers.origin),
      },
      running
    )
    if ('status' in checked) {
      res.statusCode = checked.status
      res.setHeader('content-type', 'application/json')
      res.end(checked.body)
      return
    }
    running = checked.year
    void streamBake(checked.year, run, res, () => {
      running = null
    })
  }
}
