import { bakeFrame } from '@europe-historical-atlas/core/editor/imageBake'

import type { Report } from './notice'
import type { PersistenceWords } from './persistenceWords'
import type { CartographerStoreHook } from '../state/store'
import type { BakeFrame } from '@europe-historical-atlas/core/editor/imageBake'
import type { ImageSize } from '@europe-historical-atlas/core/editor/imageGeometry'
import type { ReferenceImage } from '@europe-historical-atlas/core/editor/referenceImage'

/**
 * « Fusionner la transformation » (CARTO-702, first called « cuire » — the dev, 2026-12-11: « une fois que j'ai rendu les
 * méridiens et les latitudes perpendiculaires, ça le cuit, et je peux l'étirer pour finir de faire un Mercator »): the bent
 * picture laid into a new flat one, which takes its place in the stack while the original is kept hidden — **one step of
 * the history**, so an undo brings the bent picture back with its settings. In the code it is still « bake ».
 */

/** The part of the images' desk this gesture uses, declared here so `persistence/` never knows how anything is drawn. */
export interface BakeShelf {
  /**
   * The pixels of an image.
   * @param id - the image's id
   * @returns the decoded file, or `null` when none is held
   */
  get: (id: string) => CanvasImageSource | null
  /**
   * Keep the pixels of an image, and the file they come from.
   * @param id - the image's id
   * @param source - the decoded file
   * @param file - the file itself, to be kept beside the map
   */
  set: (id: string, source: CanvasImageSource, file: Blob) => void
}

/** What baking needs — every collaborator injected, so a test hands literals. */
export interface BakeImageDeps {
  /** The store the image is replaced in. */
  store: Pick<CartographerStoreHook, 'getState'>
  /** Where the pixels are kept. */
  desk: BakeShelf
  /** Paints the bent file into a new file: `source` carried onto the frame's mesh, as a PNG. */
  render: (source: CanvasImageSource, natural: ImageSize, frame: BakeFrame) => Promise<Blob>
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
 * Say that an image could not be merged: the console, and an alarm for the author.
 * @param deps - the report and the words
 * @param why - which sentence says it
 * @param name - the image's name
 * @param detail - what the console adds
 */
function refuse(
  deps: Pick<BakeImageDeps, 'report' | 'words'>,
  why: 'imageNotBaked' | 'imageBakeFailed' | 'imageChangedWhileBaking',
  name: string,
  detail: unknown
): void {
  const text = deps.words().t(why, { name })
  console.error(`[Cartographer] bake refused: ${text}`, detail)
  deps.report({ tone: 'alarm', topic: 'image', text })
}

/**
 * The image that stands for a bent one once baked: the new file, laid by the corners of the bent picture's extent.
 * @param held - the bent image
 * @param id - the new id
 * @param name - the new name
 * @param frame - where the bake lies
 * @returns the flat image, with no envelope and no stretch, remembering the original it comes from
 */
function bakedOf(held: ReferenceImage, id: string, name: string, frame: BakeFrame): ReferenceImage {
  return {
    id,
    name,
    natural: frame.size,
    corners: frame.corners,
    opacity: held.opacity,
    mergedFrom: held.id,
    // A locked image stays locked once merged: the click goes through the picture that takes its place (CARTO-708).
    ...(held.locked === true ? { locked: true as const } : {}),
  }
}

/**
 * Bake an image: paint its bent picture into a new file and put it in its place.
 * @param deps - the store, the desk and the ways to paint and decode
 * @param id - the image to bake
 * @returns nothing; resolves when the image is baked or refused
 */
export async function bakeImage(deps: BakeImageDeps, id: string): Promise<void> {
  const start = bakeStart(deps, id)
  if (start === null) return
  const { held, source, frame } = start
  let bitmap: ImageBitmap | null = null
  try {
    const file = await deps.render(source, held.natural, frame)
    bitmap = await deps.decode(file)
    // The picture was painted from the image as it was when the merge began: moved or bent since — the panels stay live
    // while the file is painted — it no longer matches, and laying it would put back an old state.
    if (deps.store.getState().images.find((image) => image.id === id) !== held) {
      bitmap.close()
      refuse(deps, 'imageChangedWhileBaking', held.name, 'the image changed while it was baked')
      return
    }
    const newId = deps.newId()
    const words = deps.words()
    const next = bakedOf(held, newId, words.t('imageBakedName', { name: held.name }), frame)
    const step = { kind: 'bake-image', label: words.t('imageBakeStep', { name: held.name }) }
    // The store first, the pixels next, as opening an image does. The bent image's pixels stay on the desk: an undo
    // brings it back, and it needs them.
    if (deps.store.getState().mergeImage(id, next, step)) {
      deps.desk.set(newId, bitmap, file)
      // The baked image is the one the author goes on with: selected, so its panel is there to bend it again.
      deps.store.getState().selectImage(newId)
    } else bitmap.close()
  } catch (error) {
    bitmap?.close()
    refuse(deps, 'imageBakeFailed', held.name, error)
  }
}

/**
 * What a merge starts from — the image, its pixels and where the flat picture lies — or `null` when there is nothing to
 * merge, said: an image already set aside by a merge (a warning, the gesture declined), or one with no pixels or nothing
 * to lay flat (the dialogue).
 * @param deps - the store, the desk and the words
 * @param id - the image to bake
 * @returns the three, or `null`
 */
function bakeStart(
  deps: BakeImageDeps,
  id: string
): { held: ReferenceImage; source: CanvasImageSource; frame: BakeFrame } | null {
  const held = deps.store.getState().images.find((image) => image.id === id)
  if (held?.hidden === true) {
    console.warn(`[Cartographer] merge declined: "${held.name}" is already set aside by a merge.`)
    return null
  }
  const source = deps.desk.get(id)
  const frame = held === undefined ? null : bakeFrame(held)
  if (held === undefined || source === null || frame === null) {
    refuse(
      deps,
      'imageNotBaked',
      held?.name ?? id,
      'nothing to bake: no such image, no pixels or no envelope'
    )
    return null
  }
  return { held, source, frame }
}
