import type { Report } from './notice'
import type { PersistenceWords } from './persistenceWords'
import type { FetchLike } from '@europe-historical-atlas/core/utils/fetchWithin'

/**
 * « Générer la texture » from the page (ATLAS-598, the dev, 2026-11-29: *"everything that can be put before and not
 * computed on the fly must be done before, to be called, and loaded"*): the request goes to the Cartographer's own dev
 * server (`devServer/bakeEndpoint.ts`), which has the atlas compute the map's names, overlaps and bands once — the
 * atlas then loads them instead of computing them at each opening of the map.
 *
 * **Said from start to end** (`rules/error-handling.md`): a toast when it starts, since it takes some forty seconds for
 * 1200; a toast when it is done, with the time it took; an alarm when it was not done — the reason, in the server's own
 * English, goes to the console, never inside the sentence.
 */

/** The tag every line of the console starts with. */
const LOG_TAG = '[Cartographer]'

/** A map the atlas shows is named by its year alone — `1200`, never `1200-dessin` nor a copy. */
const YEAR_MAP = /^\d{1,4}$/

/** How the generation ended. */
export type TextureBaked =
  /** Done: how long it took, in seconds. */
  | { kind: 'baked'; seconds: number }
  /** Not done: the server's reason. */
  | { kind: 'refused'; reason: string }

/** What the generation needs. */
export interface BakeTextureDeps {
  /** The transport — a `POST` is never cut short (`fetchWithin`), and this one is long. */
  fetchFile: FetchLike
  /** The dev server's route, `YEAR_BAKE_ROUTE`. */
  route: string
  /** Where what happened is said. */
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
 * Read the dev server's answer.
 * @param status - its HTTP status
 * @param body - its JSON, or `null` when it is not JSON
 * @returns how the generation ended — a 200 with no time is refused, never read as done
 */
export function textureBakedOf(status: number, body: unknown): TextureBaked {
  const fields = (typeof body === 'object' && body !== null ? body : {}) as Record<string, unknown>
  if (status === 200 && typeof fields.seconds === 'number' && Number.isFinite(fields.seconds))
    return { kind: 'baked', seconds: fields.seconds }
  return {
    kind: 'refused',
    reason:
      typeof fields.reason === 'string'
        ? fields.reason
        : `the dev server answered HTTP ${String(status)}`,
  }
}

/**
 * Build the gesture.
 * @param deps - the transport, the route, and where and how it is said
 * @returns the gesture: generate a map's texture, and say how it went; resolves `true` when it was generated
 */
export function createBakeTexture(deps: BakeTextureDeps): (map: string) => Promise<boolean> {
  return async (map) => {
    const { t } = deps.words()
    if (!isAtlasYear(map)) {
      console.warn(
        `${LOG_TAG} « Générer la texture » declined: "${map}" is not a year of the atlas`
      )
      deps.report({ tone: 'warning', topic: 'texture', text: t('textureNotAYear', { name: map }) })
      return false
    }
    deps.report({ tone: 'info', topic: 'texture', text: t('textureRunning', { year: map }) })
    let baked: TextureBaked
    try {
      const response = await deps.fetchFile(`${deps.route}/${map}`, { method: 'POST' })
      baked = textureBakedOf(response.status, await response.json().catch(() => null))
    } catch (error: unknown) {
      // The dev server itself is gone, or cut the connection: nothing was answered.
      console.error(`${LOG_TAG} the texture of ${map} was not generated: no answer`, error)
      deps.report({
        tone: 'alarm',
        topic: 'texture',
        text: deps.words().t('textureFailed', { year: map }),
      })
      return false
    }
    if (baked.kind === 'refused') {
      console.error(`${LOG_TAG} the texture of ${map} was not generated: ${baked.reason}`)
      deps.report({
        tone: 'alarm',
        topic: 'texture',
        text: deps.words().t('textureFailed', { year: map }),
      })
      return false
    }
    deps.report({
      tone: 'success',
      topic: 'texture',
      text: deps
        .words()
        .t('textureDone', { year: map, seconds: String(Math.round(baked.seconds)) }),
    })
    return true
  }
}

/** What the gesture reads of the map's session: its save and its name. */
export interface SavedMap {
  /** Save the map; resolves `true` when it landed. */
  save: () => Promise<boolean>
  /** The map's name. */
  map: () => string
}

/**
 * The menu's gesture whole: the map saved first — the atlas computes what is on disk — then its texture generated.
 * Not started when the save did not land, which the save says itself.
 * @param fetchFile - the transport
 * @param route - the dev server's route, `YEAR_BAKE_ROUTE`
 * @param report - where what happened is said
 * @param words - the sentences, in the page's language at the moment they are said
 * @returns the gesture, taking the session of the map open
 */
export function bakeAfterSave(
  fetchFile: FetchLike,
  route: string,
  report: Report,
  words: () => PersistenceWords
): (session: SavedMap) => void {
  const bake = createBakeTexture({ fetchFile, route, report, words })
  return (session) => {
    void session.save().then((saved) => (saved ? bake(session.map()) : false))
  }
}
