/**
 * The desk of the reference images (CARTO-697): what the canvas draws them from, and what opening one needs of the
 * canvas — kept beside the store and keyed by the same ids.
 *
 * **Not in the store**: a bitmap is not serialisable, and a selector on one would hand a panel a heavy opaque object;
 * and the middle of the screen is a fact of the canvas, which the store never learns. The store holds the facts
 * (`Edition.images` in `state/editionSlice`, so an undo brings an image back); this holds the pixels and the way
 * to the view. Injected into the controller and into the opening of an image — the same relay as the history's (`canvas/history/historyRelay`): the canvas registers once the
 * backdrop is baked, the menu's command asks.
 *
 * **Pixels are kept for the session**: an undo of « open the image » must be redone with its pixels, so nothing here is
 * freed when an image leaves the list (`known-issues/cartographer.md`).
 */

import type { ImageLayer } from './paint/imagePainter'
import type { ImagePoint } from '@europe-historical-atlas/core/editor/referenceImage'

/** What the canvas reads of the desk. */
export interface ReferenceImageDesk {
  /**
   * The pixels of an image.
   * @param id - the image's id
   * @returns the decoded file, or `null` when none is held under that id
   */
  get: (id: string) => CanvasImageSource | null
  /**
   * Keep the pixels of an image, replacing any held under that id — and the file they were decoded from, when it is given.
   * @param id - the image's id
   * @param source - the decoded file
   * @param file - the file itself, as it was opened
   */
  set: (id: string, source: CanvasImageSource, file?: Blob) => void
  /**
   * The file an image was opened from, to keep it beside the map (CARTO-697).
   * @param id - the image's id
   * @returns the file, or `null` when none is held under that id
   */
  fileOf: (id: string) => Blob | null
  /**
   * Let go of an image's pixels, freeing a bitmap's memory. An id nobody holds is ignored: the store says that case.
   * @param id - the image's id
   */
  delete: (id: string) => void
  /**
   * A surface to paint a translucent image's mesh on before it is laid over the map (EHA-699): one, kept and emptied at each
   * call, grown to the size asked.
   * @param width - its width in pixels
   * @param height - its height in pixels
   * @returns the surface, empty
   * @throws when the page cannot make a 2D canvas
   */
  layer: (width: number, height: number) => ImageLayer
  /**
   * Install the canvas's answer to « where is the middle of the screen ». The last one registered is the one asked.
   * @param answer - the middle of the screen in backdrop pixels, or `null` when the canvas has no size yet
   * @returns a function that uninstalls it, if it is still the one installed
   */
  registerCentre: (answer: () => ImagePoint | null) => () => void
  /**
   * The middle of the screen, where a new image is laid.
   * @returns the point in backdrop pixels, or `null` when no canvas is there to answer — the caller says so
   */
  centre: () => ImagePoint | null
}

/** A bitmap frees its pixels by `close`; an image element has no such call. */
interface Closable {
  /** Free the pixels. */
  close: () => void
}

/**
 * Whether a source can free its pixels.
 * @param source - a decoded file
 * @returns `true` for an `ImageBitmap`
 */
function isClosable(source: CanvasImageSource): source is CanvasImageSource & Closable {
  return 'close' in source && typeof source.close === 'function'
}

/**
 * Remove an id and free its pixels.
 * @param held - the pixels
 * @param files - the files they were decoded from
 * @param id - the image's id
 */
function forget(held: Map<string, CanvasImageSource>, files: Map<string, Blob>, id: string): void {
  files.delete(id)
  const source = held.get(id)
  if (source === undefined) return
  if (isClosable(source)) source.close()
  held.delete(id)
}

/**
 * An empty desk: no image, no canvas.
 * @param makeCanvas - how a surface for the translucent meshes is made, asked at the first one — the page's own by default
 * @returns the desk
 */
export function createReferenceImageDesk(
  makeCanvas: () => HTMLCanvasElement = () => document.createElement('canvas')
): ReferenceImageDesk {
  let surface: HTMLCanvasElement | null = null
  const held = new Map<string, CanvasImageSource>()
  const files = new Map<string, Blob>()
  let answer: (() => ImagePoint | null) | null = null
  return {
    get: (id) => held.get(id) ?? null,
    set: (id, source, file) => {
      if (held.get(id) !== source) forget(held, files, id)
      held.set(id, source)
      if (file !== undefined) files.set(id, file)
    },
    fileOf: (id) => files.get(id) ?? null,
    delete: (id) => {
      forget(held, files, id)
    },
    layer: (width, height) => {
      surface ??= makeCanvas()
      // A canvas is emptied by being resized, and a resize costs: only when the size changed.
      if (surface.width !== width || surface.height !== height) {
        surface.width = width
        surface.height = height
      }
      const ctx = surface.getContext('2d')
      if (ctx === null)
        throw new Error('[Cartographer] the page cannot make a 2D canvas for the images.')
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.clearRect(0, 0, width, height)
      return { ctx, source: surface }
    },
    registerCentre: (next) => {
      answer = next
      return () => {
        if (answer === next) answer = null
      }
    },
    centre: () => (answer === null ? null : answer()),
  }
}
