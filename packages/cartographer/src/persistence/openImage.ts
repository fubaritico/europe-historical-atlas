import { placeReferenceImage } from '@europe-historical-atlas/core/editor/referenceImage'

import { pickImageFile } from './pickImageFile'

import type { Report } from './notice'
import type { PersistenceWords } from './persistenceWords'
import type { ImagePickerPage } from './pickImageFile'
import type { CartographerStoreHook } from '../state/store'
import type { ImagePoint } from '@europe-historical-atlas/core/editor/referenceImage'

/**
 * « Ouvrir une image… » (CARTO-697): a plate from the disk, laid over the map at the size the author sees it, in
 * the middle of the screen. The file is picked, decoded and placed; what is refused is said, never dropped.
 */

/**
 * The part of the images' desk this gesture uses — declared here, in this layer, so `persistence/` never knows how
 * anything is drawn. The canvas's own desk (`canvas/referenceImageDesk`) satisfies it.
 */
export interface ImageShelf {
  /**
   * Keep the pixels of an image, and the file they come from.
   * @param id - the image's id
   * @param source - the decoded file
   * @param file - the file itself, to be kept beside the map
   */
  set: (id: string, source: CanvasImageSource, file: Blob) => void
  /**
   * The middle of the screen, in backdrop pixels.
   * @returns the point, or `null` when no canvas is there to answer
   */
  centre: () => ImagePoint | null
}

/** What opening an image needs — every collaborator injected, so a test hands literals. */
export interface OpenImageDeps {
  /** The store the image is added to, and the view it is laid in. */
  store: Pick<CartographerStoreHook, 'getState'>
  /** Where the decoded pixels are kept, and the middle of the screen asked from. */
  desk: ImageShelf
  /** Asks the author for a file: `null` when they cancel. */
  pick: () => Promise<File | null>
  /** Decodes a file into pixels; rejects for a file that is not an image. */
  decode: (file: Blob) => Promise<ImageBitmap>
  /** A new id, unique in the session. */
  newId: () => string
  /** Where a refusal is said — the error dialogue. */
  report: Report
  /** The sentences, in the language of the moment. */
  words: () => PersistenceWords
}

/**
 * Say that the image could not be laid: the console, and an alarm for the author.
 * @param deps - the report and the words
 * @param text - the sentence
 * @param detail - what the console adds
 */
function refuse(deps: Pick<OpenImageDeps, 'report'>, text: string, detail: unknown): void {
  console.error(`[Cartographer] open image refused: ${text}`, detail)
  deps.report({ tone: 'alarm', topic: 'image', text })
}

/**
 * Pick a file, decode it and lay it on the map. A cancelled pick does nothing — it is the author's choice, not a
 * refusal. The view is asked before the file is: with no canvas to lay it on, picking one would be for nothing.
 * @param deps - the store, the desk and the ways to pick and decode
 * @returns nothing; resolves when the image is laid or refused
 */
export async function openImage(deps: OpenImageDeps): Promise<void> {
  const centre = deps.desk.centre()
  const scale = deps.store.getState().viewport.scale
  if (centre === null || !(scale > 0)) {
    const text = deps.words().t('imageNoView')
    console.warn(`[Cartographer] open image declined: ${text}`)
    deps.report({ tone: 'alarm', topic: 'image', text })
    return
  }
  const file = await deps.pick()
  if (file === null) return
  let bitmap: ImageBitmap | null = null
  try {
    bitmap = await deps.decode(file)
    const id = deps.newId()
    const image = placeReferenceImage(
      id,
      file.name,
      { width: bitmap.width, height: bitmap.height },
      centre,
      scale
    )
    const step = { kind: 'add-image', label: deps.words().t('imageStep', { name: file.name }) }
    // The store first, the pixels next: both run before the next frame (a repaint is coalesced on one), and an id the
    // store refuses must not replace — and free — the pixels of the image already held under it.
    if (deps.store.getState().addImage(image, step)) deps.desk.set(id, bitmap, file)
    else bitmap.close()
  } catch (error) {
    bitmap?.close()
    refuse(deps, deps.words().t('imageUnreadable', { name: file.name }), error)
  }
}

/**
 * The browser's own ways to pick, decode and name an image — what the application hands {@link openImage}.
 * @param page - the page, for its file chooser
 * @returns the three browser-bound dependencies
 */
export function browserImageIo(
  page: ImagePickerPage
): Pick<OpenImageDeps, 'pick' | 'decode' | 'newId'> {
  return {
    pick: () => pickImageFile(page),
    decode: (file) => createImageBitmap(file),
    newId: () => crypto.randomUUID(),
  }
}

/** What the command needs: {@link OpenImageDeps}, with the page in place of the browser-bound three. */
export type OpenImageGestureDeps = Omit<OpenImageDeps, 'pick' | 'decode' | 'newId'> & {
  /** The page, for the file chooser. */
  page: ImagePickerPage
}

/**
 * {@link openImage} as a command: a function that starts it and returns at once — what a menu entry calls. Opening
 * never rejects (every refusal is said), so the promise is left to run.
 * **One opening at a time**: a second call while a chooser or a decode is pending does nothing, said in the console.
 * @param params - the store, the desk, the page and where a refusal is said
 * @param params.page - the page, for the file chooser
 * @returns the command
 */
export function openImageGesture({ page, ...deps }: OpenImageGestureDeps): () => void {
  const io = browserImageIo(page)
  let running = false
  return () => {
    if (running) {
      console.warn('[Cartographer] open image declined: an image is already being opened.')
      return
    }
    running = true
    void openImage({ ...deps, ...io }).finally(() => {
      running = false
    })
  }
}
