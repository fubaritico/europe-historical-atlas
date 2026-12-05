import { bakeEventOf } from '@europe-historical-atlas/core/pipeline/bakeProgress'

import { createBakeWindow } from './bakeWindow'

import type { BakeWindow } from './bakeWindow'
import type { SaveFirstAnswer, SaveFirstReason } from './mapChange'
import type { Report } from './notice'
import type { PersistenceWords } from './persistenceWords'
import type { FetchLike } from '@europe-historical-atlas/core/utils/fetchWithin'

/**
 * « Générer la texture » from the page (ATLAS-598, the dev, 2026-11-29: *"everything that can be put before and not
 * computed on the fly must be done before, to be called, and loaded"*): the request goes to the Cartographer's own dev
 * server (`devServer/bakeEndpoint.ts`), which has the atlas compute the map's names, overlaps, bands, fills and settled
 * year once — the atlas then loads them instead of computing them at each opening of the map.
 *
 * **In a window, from start to end** (CARTO-648, the dev, 2026-12-05): a window over a veil says each step as the server
 * announces it, nothing else can be done, « Annuler » stops the generation, and the window goes by itself once it is
 * done — a toast then says the time it took. A failure keeps the window open on the step and the reason, until
 * « Annuler »; the reason also goes to the console (`rules/error-handling.md`).
 */

/** The tag every line of the console starts with. */
const LOG_TAG = '[Cartographer]'

/** A map the atlas shows is named by its year alone — `1200`, never `1200-dessin` nor a copy. */
const YEAR_MAP = /^\d{1,4}$/

/** What the generation needs. */
export interface BakeTextureDeps {
  /** The transport — a `POST` is never cut short (`fetchWithin`), and this one is long. */
  fetchFile: FetchLike
  /** The dev server's route, `YEAR_BAKE_ROUTE`. */
  route: string
  /** The window the generation is shown in. */
  window: BakeWindow
  /** Where the end is said: the time it took, or that it was cancelled. */
  report: Report
  /** The sentences, in the page's language at the moment they are said. */
  words: () => PersistenceWords
}

/**
 * Whether a map is one the atlas shows: named by its year alone.
 * @param map - the map's name
 * @returns `true` for `1200`; `false` for a copy, a working map, an autosave
 */
export function isAtlasYear(map: string): boolean {
  return YEAR_MAP.test(map)
}

/**
 * Why the dev server refused before computing anything.
 * @param status - its HTTP status
 * @param body - its JSON, or `null` when it is not JSON
 * @returns the reason it gave, or its status
 */
export function refusalReasonOf(status: number, body: unknown): string {
  const fields = (typeof body === 'object' && body !== null ? body : {}) as Record<string, unknown>
  return typeof fields.reason === 'string'
    ? fields.reason
    : `the dev server answered HTTP ${String(status)}`
}

/**
 * The lines of a streamed answer, as they arrive.
 * @param body - the answer's body
 * @yields each whole line, without its end; a last line with no end of line too
 */
async function* linesOf(body: ReadableStream<Uint8Array>): AsyncGenerator<string> {
  const reader = body.getReader()
  const decoder = new TextDecoder()
  let pending = ''
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    const lines = (pending + decoder.decode(value, { stream: true })).split('\n')
    pending = lines.pop() ?? ''
    for (const line of lines) if (line.trim() !== '') yield line
  }
  const last = pending + decoder.decode()
  if (last.trim() !== '') yield last
}

/**
 * Read the dev server's answer to its end, moving the window along each step.
 * @param body - the answer's body
 * @param window - the window
 * @returns the generation's end — done and its time, or failed and why
 */
async function followAnswer(
  body: ReadableStream<Uint8Array>,
  window: BakeWindow
): Promise<{ readonly seconds: number } | { readonly reason: string }> {
  for await (const line of linesOf(body)) {
    const event = bakeEventOf(line)
    if (event === null)
      return { reason: `the dev server sent a line that is not an event: ${line}` }
    if (event.kind === 'step') window.step(event.step)
    else if (event.kind === 'failed') return { reason: event.reason }
    else return { seconds: event.seconds }
  }
  return { reason: 'the dev server ended its answer before the generation ended' }
}

/**
 * Decline a map the atlas does not show, said.
 * @param deps - where and how it is said
 * @param map - the map's name
 * @returns `false`
 */
function declineNotAYear(deps: BakeTextureDeps, map: string): false {
  console.warn(`${LOG_TAG} « Générer la texture » declined: "${map}" is not a year of the atlas`)
  deps.report({
    tone: 'warning',
    topic: 'texture',
    text: deps.words().t('textureNotAYear', { name: map }),
  })
  return false
}

/**
 * Say the author cancelled the generation — the window already closed by « Annuler ».
 * @param deps - where and how it is said
 * @param map - the map's name
 * @returns `false`
 */
function sayCancelled(deps: BakeTextureDeps, map: string): false {
  console.warn(`${LOG_TAG} the texture of ${map} was cancelled by the author`)
  deps.report({
    tone: 'info',
    topic: 'texture',
    text: deps.words().t('textureCancelled', { year: map }),
  })
  return false
}

/**
 * Build the gesture.
 * @param deps - the transport, the route, the window, and where and how the end is said
 * @returns the gesture: generate a map's texture in the window; resolves `true` when it was generated
 */
export function createBakeTexture(deps: BakeTextureDeps): (map: string) => Promise<boolean> {
  return async (map) => {
    if (!isAtlasYear(map)) return declineNotAYear(deps, map)
    const controller = new AbortController()
    // Read in the `catch`, after an `await`: an object, so the type checker does not take it for always false.
    const author = { cancelled: false }
    deps.window.open(map, () => {
      author.cancelled = true
      controller.abort()
    })
    const fail = (reason: string, error?: unknown): false => {
      console.error(`${LOG_TAG} the texture of ${map} was not generated: ${reason}`, error ?? '')
      // The server stops at once when the page leaves its answer: nothing goes on behind the failure.
      controller.abort()
      deps.window.fail(reason)
      return false
    }
    try {
      const response = await deps.fetchFile(`${deps.route}/${map}`, {
        method: 'POST',
        signal: controller.signal,
      })
      if (!response.ok || response.body === null) {
        // A refusal's body that is not JSON is read as none: its status is said instead (`refusalReasonOf`).
        const refusal: unknown = await response.json().catch(() => null)
        // « Annuler » pressed while the refusal was read: a cancellation, not a failure (review QUAL-003).
        if (author.cancelled) return sayCancelled(deps, map)
        return fail(refusalReasonOf(response.status, refusal))
      }
      const end = await followAnswer(response.body, deps.window)
      if ('reason' in end) return fail(end.reason)
      deps.window.close()
      const seconds = String(Math.round(end.seconds))
      deps.report({
        tone: 'success',
        topic: 'texture',
        text: deps.words().t('textureDone', { year: map, seconds }),
      })
      return true
    } catch (error: unknown) {
      return author.cancelled
        ? sayCancelled(deps, map)
        : fail('no answer from the dev server', error)
    }
  }
}

/** What the gesture reads of the map's session: whether it changed, its save and its name. */
export interface SavedMap {
  /** Whether the map holds changes not yet saved. */
  isModified: () => boolean
  /** Save the map; resolves `true` when it landed. */
  save: () => Promise<boolean>
  /** The map's name. */
  map: () => string
}

/** What the menu's gesture needs. */
export interface BakeAfterSaveDeps {
  /** The generation itself, `createBakeTexture`. */
  bake: (map: string) => Promise<boolean>
  /** Ask « save first? » — here « save the map and start the generation? » (`SaveFirstDialog`). */
  askSaveFirst: (reason: SaveFirstReason) => Promise<SaveFirstAnswer>
  /** Where a fault of the question is said. */
  report: Report
  /** The sentences, in the page's language at the moment they are said. */
  words: () => PersistenceWords
}

/**
 * The menu's gesture whole (CARTO-648, the dev, 2026-12-05): the atlas computes what is on disk, so a map holding
 * changes asks first « Voulez-vous enregistrer la carte et lancer la génération ? » — [Oui] saves, then generates;
 * anything else generates nothing. Not started when the save did not land, which the save says itself.
 * @param deps - the generation, the question, and where a fault is said
 * @returns the gesture, taking the session of the map open
 */
export function bakeAfterSave(deps: BakeAfterSaveDeps): (session: SavedMap) => Promise<boolean> {
  return async (session) => {
    const map = session.map()
    if (!session.isModified()) return deps.bake(map)
    let answer: SaveFirstAnswer
    try {
      answer = await deps.askSaveFirst({ kind: 'bake' })
    } catch (error: unknown) {
      // A question already up (the relay busy) — a wiring fault, said loudly; nothing is generated.
      console.error(`${LOG_TAG} the texture of ${map}: the question could not be asked`, error)
      deps.report({ tone: 'alarm', topic: 'texture', text: deps.words().t('textureAskFailed') })
      return false
    }
    if (answer !== 'yes') {
      console.warn(`${LOG_TAG} the texture of ${map} not generated: the author said ${answer}`)
      return false
    }
    return (await session.save()) ? deps.bake(map) : false
  }
}

/** « Générer la texture » as the menu runs it: its window, for `BakeDialog`, and the gesture. */
export interface BakeGesture {
  /** The window the generation is shown in. */
  window: BakeWindow
  /** The gesture, taking the session of the map open. */
  run: (session: SavedMap) => void
}

/**
 * « Générer la texture » whole, as the composition root wires it (ATLAS-598, CARTO-648): the window, the question
 * before a map holding changes, the generation — one at a time.
 * @param fetchFile - the transport
 * @param route - the dev server's route, `YEAR_BAKE_ROUTE`
 * @param askSaveFirst - ask « save first? »
 * @param report - where what happened is said
 * @param words - the sentences, in the page's language at the moment they are said
 * @returns the window and the gesture
 */
export function bakeGesture(
  fetchFile: FetchLike,
  route: string,
  askSaveFirst: BakeAfterSaveDeps['askSaveFirst'],
  report: Report,
  words: () => PersistenceWords
): BakeGesture {
  const window = createBakeWindow()
  const bake = createBakeTexture({ fetchFile, route, window, report, words })
  const run = bakeAfterSave({ bake, askSaveFirst, report, words })
  // One at a time, from the question to the end (review QUAL-001): while the map saves the page is not yet behind the
  // window, and a second click would ask again and start a second generation.
  let busy = false
  return {
    window,
    run: (session) => {
      if (busy) {
        console.warn(
          `${LOG_TAG} « Générer la texture » declined: a generation is already under way`
        )
        return
      }
      busy = true
      void run(session).finally(() => {
        busy = false
      })
    },
  }
}
