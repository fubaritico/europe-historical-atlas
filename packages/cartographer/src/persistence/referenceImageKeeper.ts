import { imageOfStored, manifestOf } from '@europe-historical-atlas/core/editor/referenceImageFile'

import type { AutosaveTimers } from './autosaveKeeper'
import type { Report } from './notice'
import type { PersistenceWords } from './persistenceWords'
import type { ReferenceImageClient } from './referenceImageClient'
import type { CartographerStoreHook } from '../state/store'
import type { ReferenceImage } from '@europe-historical-atlas/core/editor/referenceImage'
import type { ImagesManifest } from '@europe-historical-atlas/core/editor/referenceImageFile'

/**
 * The reference images, kept beside the map between two visits (CARTO-697): put back when the page opens on a map, and
 * written — a moment after each change — under the map's name, **out of the repository** (`devServer/
 * referenceImagesEndpoint.ts`). The dev: an image is placed to be worked on; closing the page must not lose its place.
 *
 * **Nothing is written before the images are put back**: an empty list written over what was kept would lose it. And
 * **when putting them back fails, nothing is written this session**, for the same reason, said to the author.
 */

/** The part of the images' desk the keeper uses — declared here, in this layer. */
export interface ImageKeep {
  /**
   * Keep the pixels of an image and the file they come from.
   * @param id - the image's id
   * @param source - the decoded file
   * @param file - the file
   */
  set: (id: string, source: CanvasImageSource, file: Blob) => void
  /**
   * The file an image was opened from.
   * @param id - the image's id
   * @returns the file, or `null`
   */
  fileOf: (id: string) => Blob | null
}

/** The map the page is, read and listened to — `ui/utils/mapNameSource`, by shape. */
export interface KeptMapName {
  /**
   * The map's name now.
   * @returns the name, or `null` on the start screen
   */
  get: () => string | null
  /**
   * Listen to it changing.
   * @param listener - called after each change
   * @returns a function that stops listening
   */
  subscribe: (listener: () => void) => () => void
}

/** What the keeper needs — every collaborator injected. */
export interface ReferenceImageKeeperDeps {
  /** The store: the images to keep, and where they are put back. */
  store: Pick<CartographerStoreHook, 'getState' | 'subscribe'>
  /** Where the pixels and the files are. */
  desk: ImageKeep
  /** The endpoint. */
  client: ReferenceImageClient
  /** The map's name. */
  mapName: KeptMapName
  /** Decodes a file into pixels; rejects for a file that is not an image. */
  decode: (file: Blob) => Promise<ImageBitmap>
  /** The delay before a change is written. */
  timers: AutosaveTimers
  /** Where a refusal is said — the error dialogue. */
  report: Report
  /** The sentences, in the language of the moment. */
  words: () => PersistenceWords
  /** How long a change waits before it is written, in milliseconds. */
  delayMs: number
}

/**
 * Say that something about the images could not be done: the console, and the error dialogue.
 * @param deps - the report
 * @param text - the sentence
 * @param error - what the console adds
 */
function say(deps: Pick<ReferenceImageKeeperDeps, 'report'>, text: string, error: unknown): void {
  console.error(`[Cartographer] reference images: ${text}`, error)
  deps.report({ tone: 'alarm', topic: 'image', text })
}

/**
 * Read a map's kept images back into the desk.
 * @param deps - the collaborators
 * @param map - the map
 * @param manifest - what is kept for it
 * @returns the images put back, and whether every one of them could be
 */
async function reopen(
  deps: ReferenceImageKeeperDeps,
  map: string,
  manifest: ImagesManifest
): Promise<{ images: ReferenceImage[]; complete: boolean }> {
  const images: ReferenceImage[] = []
  const failed: string[] = []
  for (const stored of manifest.images) {
    try {
      const file = await deps.client.readFile(map, stored.id)
      deps.desk.set(stored.id, await deps.decode(file), file)
      images.push(imageOfStored(stored))
    } catch (error) {
      failed.push(stored.name)
      console.error(`[Cartographer] reference images: "${stored.name}" not reopened`, error)
    }
  }
  // One alarm to a topic: the dialogue would keep the last of several, so the names are said together.
  if (failed.length > 0) {
    deps.report({
      tone: 'alarm',
      topic: 'image',
      text: deps.words().t('imageNotRestored', { name: failed.join(', ') }),
    })
  }
  const complete = failed.length === 0
  return { images, complete }
}

/** What the keeper remembers between two writes. */
interface KeeperState {
  /** The images whose file is already on disk, by map. */
  uploaded: Map<string, Set<string>>
  /** The manifest last written, by map. */
  written: Map<string, string>
  /** Whether what was kept has been put back — nothing is written before. */
  ready: boolean
  /** Whether the last write failed, so one dialogue says a run of failures. */
  failing: boolean
  /** The write waiting for its delay. */
  timer: number | null
  /** The writes, one after the other. */
  queue: Promise<void>
}

/**
 * The type of an image's file, as the manifest keeps it.
 * @param deps - the desk
 * @param id - the image's id
 * @returns the type, empty when no file is held (the endpoint then refuses the manifest, said)
 */
function mimeOf(deps: Pick<ReferenceImageKeeperDeps, 'desk'>, id: string): string {
  return deps.desk.fileOf(id)?.type ?? ''
}

/**
 * Write what the map's images are now: the files not yet on disk, then the manifest when it changed.
 * @param deps - the collaborators
 * @param state - what the keeper remembers
 * @param map - the map
 */
async function write(
  deps: ReferenceImageKeeperDeps,
  state: KeeperState,
  map: string
): Promise<void> {
  const { images } = deps.store.getState()
  const done = state.uploaded.get(map) ?? new Set<string>()
  for (const image of images) {
    if (done.has(image.id)) continue
    const file = deps.desk.fileOf(image.id)
    if (file === null) throw new Error(`no file is held for the image ${image.id}`)
    await deps.client.writeFile(map, image.id, file)
    done.add(image.id)
  }
  state.uploaded.set(map, done)
  const manifest = manifestOf(images, (id) => mimeOf(deps, id))
  const text = JSON.stringify(manifest)
  if (state.written.get(map) === text || (images.length === 0 && !state.written.has(map))) return
  await deps.client.writeManifest(map, manifest)
  state.written.set(map, text)
}

/**
 * One write, its failure said — once for a run of them: each later change would otherwise open the dialogue again.
 * @param deps - the collaborators
 * @param state - what the keeper remembers
 */
async function sync(deps: ReferenceImageKeeperDeps, state: KeeperState): Promise<void> {
  const map = deps.mapName.get()
  if (!state.ready || map === null) return
  try {
    await write(deps, state, map)
    state.failing = false
  } catch (error) {
    if (!state.failing) say(deps, deps.words().t('imageNotKept'), error)
    else console.error('[Cartographer] reference images: still not kept', error)
    state.failing = true
  }
}

/**
 * Ask for a write after the delay, in place of the one waiting.
 * @param deps - the collaborators
 * @param state - what the keeper remembers
 */
function schedule(deps: ReferenceImageKeeperDeps, state: KeeperState): void {
  if (state.timer !== null) deps.timers.clear(state.timer)
  state.timer = deps.timers.set(() => {
    state.timer = null
    state.queue = state.queue.then(() => sync(deps, state))
  }, deps.delayMs)
}

/**
 * Put back what is kept for the map, and only then let writes begin — never after a failure: a list written over what
 * could not be read would lose it.
 * @param deps - the collaborators
 * @param state - what the keeper remembers
 * @param map - the map the page opened
 */
async function restore(
  deps: ReferenceImageKeeperDeps,
  state: KeeperState,
  map: string
): Promise<void> {
  try {
    const manifest = await deps.client.readManifest(map)
    if (manifest !== null) {
      const back = await reopen(deps, map, manifest)
      const step = { kind: 'restore-images', label: deps.words().t('imageRestoreStep') }
      deps.store.getState().restoreImages(back.images, step)
      state.uploaded.set(map, new Set(back.images.map((image) => image.id)))
      state.written.set(map, JSON.stringify(manifestOf(back.images, (id) => mimeOf(deps, id))))
      if (!back.complete) return
    }
    state.ready = true
    schedule(deps, state)
  } catch (error) {
    say(deps, deps.words().t('imageNotKept'), error)
  }
}

/**
 * Keep the images of the map the page is, from now on: put them back, then write each change.
 * @param deps - the collaborators
 * @returns a function that stops keeping them
 */
export function startReferenceImages(deps: ReferenceImageKeeperDeps): () => void {
  const state: KeeperState = {
    uploaded: new Map(),
    written: new Map(),
    ready: false,
    failing: false,
    timer: null,
    queue: Promise.resolve(),
  }
  const ask = (): void => {
    schedule(deps, state)
  }
  const stops = [
    deps.store.subscribe((current) => current.images, ask),
    deps.mapName.subscribe(ask),
  ]
  const first = deps.mapName.get()
  if (first !== null) void restore(deps, state, first)
  return () => {
    for (const stop of stops) stop()
    if (state.timer !== null) deps.timers.clear(state.timer)
  }
}
