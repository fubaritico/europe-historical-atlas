import {
  withImageCorners,
  withImageOpacity,
  withImageWarp,
} from '@europe-historical-atlas/core/editor/referenceImage'

import type { Edition } from './edition'
import type { History, HistoryStep } from '@europe-historical-atlas/core/editor/history'
import type { ImageWarp } from '@europe-historical-atlas/core/editor/imageWarp'
import type {
  ImageCorners,
  ReferenceImage,
} from '@europe-historical-atlas/core/editor/referenceImage'

/** What the chrome may do to the reference images (CARTO-697). */
export interface ImageActions {
  /**
   * Lay a reference image over the map, as one undoable step. An id already in use is refused and said.
   * @param image - the image, placed
   * @param step - how `{History}` and `[↶ Undo]` name the gesture
   * @returns `false` when the id is taken, and nothing happened
   */
  addImage: (image: ReferenceImage, step: HistoryStep) => boolean
  /**
   * Take a reference image off the map, as one undoable step. An id nobody holds is refused and said.
   * @param id - the image's id
   * @param step - how the gesture is named
   * @returns `false` when no image has that id, and nothing happened
   */
  removeImage: (id: string, step: HistoryStep) => boolean
  /**
   * Put back the images a map was left with (CARTO-697), read from disk once the map is open. On a line still at its
   * origin they **are** the origin — an undo never takes them off; once the author has begun, they are laid as one step.
   * @param images - the images, back to front
   * @param step - how the step is named, when one is needed
   */
  restoreImages: (images: readonly ReferenceImage[], step: HistoryStep) => void
  /**
   * Show an image at another opacity **without recording a step**: what a slider does while it is dragged. The gesture
   * is recorded once, when it ends, by `commit`. The document's version is left as it is, so nothing the map derives
   * from the document is computed again for every tick.
   * @param id - the image's id
   * @param opacity - from 0 to 100
   * @returns `false` when no image has that id or the opacity is not a number, said, and nothing changed
   */
  previewImageOpacity: (id: string, opacity: number) => boolean
  /**
   * Show an image with another envelope **without recording a step**, as a slider of the envelope does while it is
   * dragged (EHA-699); the caller records the gesture once, at its end, with `commit`.
   * @param id - the image's id
   * @param warp - the envelope, or `null` to flatten the image
   * @returns `false` when no image has that id or a value is not a number, said, and nothing changed
   */
  previewImageWarp: (id: string, warp: ImageWarp | null) => boolean
  /**
   * Show an image with its corners moved **without recording a step**, as a corner's handle does while it is dragged
   * (EHA-699); the caller records the gesture once, at its end, with `commit`.
   * @param id - the image's id
   * @param corners - the four corners, in backdrop pixels
   * @returns `false` when no image has that id or the corners are not a convex quadrilateral, said, and nothing changed
   */
  previewImageCorners: (id: string, corners: ImageCorners) => boolean
}

/** What the actions are built on. */
interface ImageBase {
  /** The undo line. */
  line: History<Edition>
  /** Hand the edition to the store (the version bumped). */
  publish: (edition: Edition) => void
  /** Read the working edition. */
  current: () => Edition
  /** Hand a list of images to the store alone, the version left as it is. */
  publishImages: (images: readonly ReferenceImage[]) => void
}

/**
 * Record a new list of images as one step.
 * @param base - the line and the store's ways
 * @param images - the new list
 * @param step - how the step is named
 */
function recordImages(base: ImageBase, images: readonly ReferenceImage[], step: HistoryStep): void {
  const next: Edition = { document: base.current().document, images }
  base.line.commit(step, next)
  base.publish(next)
}

/**
 * Lay one image or take one off, each a step of the line.
 * @param base - the line and the store's ways
 * @returns `addImage` and `removeImage`
 */
function listActions(base: ImageBase): Pick<ImageActions, 'addImage' | 'removeImage'> {
  return {
    addImage: (image, step) => {
      const { images } = base.current()
      if (images.some((held) => held.id === image.id)) {
        console.error(
          `[Cartographer] the image id ${image.id} is already in use; "${image.name}" not added.`
        )
        return false
      }
      recordImages(base, [...images, image], step)
      return true
    },
    removeImage: (id, step) => {
      const { images } = base.current()
      if (!images.some((held) => held.id === id)) {
        console.error(`[Cartographer] no image has the id ${id}; nothing removed.`)
        return false
      }
      recordImages(
        base,
        images.filter((held) => held.id !== id),
        step
      )
      return true
    },
  }
}

/**
 * Show a preview of the images, or refuse it, said.
 * @param base - the line and the store's ways
 * @param next - the images with the change made, or `null` when the change was refused
 * @param refused - what was asked, for the console when it is refused
 * @returns `false` when it was refused, and nothing changed
 */
function previewed(
  base: ImageBase,
  next: readonly ReferenceImage[] | null,
  refused: string
): boolean {
  if (next === null) {
    console.error(`[Cartographer] ${refused}; kept as it was.`)
    return false
  }
  base.publishImages(next)
  return true
}

/**
 * What changes the images without being a gesture of its own: the preview of an opacity, and the images a map was left
 * with, put back once it is open.
 * @param base - the line and the store's ways
 * @returns `previewImageOpacity` and `restoreImages`
 */
function ambientActions(
  base: ImageBase
): Pick<
  ImageActions,
  'previewImageOpacity' | 'previewImageWarp' | 'previewImageCorners' | 'restoreImages'
> {
  return {
    restoreImages: (images, step) => {
      if (images.length === 0) return
      const origin = base.line.rows[0]
      if (base.line.canUndo || origin === undefined) {
        // The page was usable while the images were read: one laid since stays, after the restored ones.
        const restored = new Set(images.map((image) => image.id))
        const laid = base.current().images.filter((image) => !restored.has(image.id))
        recordImages(base, [...images, ...laid], step)
        return
      }
      const next: Edition = { document: base.current().document, images }
      base.line.reset(next, { kind: origin.kind, label: origin.label })
      base.publish(next)
    },
    previewImageOpacity: (id, opacity) =>
      previewed(
        base,
        withImageOpacity(base.current().images, id, opacity),
        `the image ${id} was given the opacity ${String(opacity)}`
      ),
    previewImageWarp: (id, warp) =>
      previewed(
        base,
        withImageWarp(base.current().images, id, warp),
        `the image ${id} was given the envelope ${JSON.stringify(warp)}`
      ),
    previewImageCorners: (id, corners) =>
      previewed(
        base,
        withImageCorners(base.current().images, id, corners),
        `the image ${id} was given corners ${JSON.stringify(corners)}`
      ),
  }
}

/**
 * The reference images' gestures (CARTO-697): lay one and take one off, each a step of the line; the preview of an
 * opacity, which the caller records at the end of its gesture; and the restoring of what a map was left with.
 * @param line - the undo line
 * @param publish - hand the edition to the store (the version bumped)
 * @param current - read the working edition
 * @param publishImages - hand a list of images to the store alone, the version left as it is
 * @returns the actions
 */
export function imageActions(
  line: History<Edition>,
  publish: (edition: Edition) => void,
  current: () => Edition,
  publishImages: (images: readonly ReferenceImage[]) => void
): ImageActions {
  const base: ImageBase = { line, publish, current, publishImages }
  return { ...listActions(base), ...ambientActions(base) }
}
