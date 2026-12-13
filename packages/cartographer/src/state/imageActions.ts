import { withImageMoved } from '@europe-historical-atlas/core/editor/imageStacking'
import {
  withImageCorners,
  withImageLocked,
  withImageOpacity,
  withImageStretch,
  withImageWarp,
} from '@europe-historical-atlas/core/editor/referenceImage'

import type { Edition } from './edition'
import type { History, HistoryStep } from '@europe-historical-atlas/core/editor/history'
import type { ImageWarp } from '@europe-historical-atlas/core/editor/imageWarp'
import type {
  ImageCorners,
  ReferenceImage,
} from '@europe-historical-atlas/core/editor/referenceImage'
import type { StackingMove } from '@europe-historical-atlas/core/editor/stacking'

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
   * Take a reference image off the map, as one undoable step. An id nobody holds is refused and said. A merge is a pair,
   * kept whole (the review of 2026-12-13): taking off an image merged from a hidden original shows the original again, and
   * taking off a hidden original makes the image merged from it an ordinary one.
   * @param id - the image's id
   * @param step - how the gesture is named
   * @returns `false` when no image has that id, and nothing happened
   */
  removeImage: (id: string, step: HistoryStep) => boolean
  /**
   * Merge an image's transformation (« Fusionner la transformation », CARTO-702): the flat picture it made takes its place in
   * the stack, and the original is **kept, hidden**, so « Réinitialiser » can bring it back. One undoable step. An id nobody
   * holds, an image already set aside by a merge, or a new id already in use, is refused and said.
   * @param oldId - the id of the image merged
   * @param image - the flat image that takes its place, with a new id and `mergedFrom` set to the old one
   * @param step - how the gesture is named
   * @returns `false` when the old id is unknown or hidden, or the new one is taken, and nothing happened
   */
  mergeImage: (oldId: string, image: ReferenceImage, step: HistoryStep) => boolean
  /**
   * « Réinitialiser » (the dev's mockup, 2026-12-11): a merged image gives its place back to the original, which was kept as
   * it was before the merge, envelope included; an image still bent loses its envelope. One undoable step.
   * @param id - the image's id
   * @param step - how the gesture is named
   * @returns the id of the image now in that place, or `null` when there is nothing to reset, said
   */
  resetEnvelope: (id: string, step: HistoryStep) => string | null
  /**
   * Lock an image, or unlock it (CARTO-708): a click on the map goes through a locked one. One undoable step. An id
   * nobody holds, or an image already so, is declined and said.
   * @param id - the image's id
   * @param locked - whether it is to be locked
   * @param step - how the gesture is named
   * @returns `false` when nothing changed
   */
  setImageLocked: (id: string, locked: boolean, step: HistoryStep) => boolean
  /**
   * Move an image in the stacking — Illustrator's four Arrange commands (CARTO-708). One undoable step. A move that would
   * change nothing, or an image unknown or hidden, is declined and said.
   * @param id - the image's id
   * @param move - the command
   * @param step - how the gesture is named
   * @returns `false` when nothing moved
   */
  restackImage: (id: string, move: StackingMove, step: HistoryStep) => boolean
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
   * @returns `false` when no image has that id, a value is not a number or the corners cannot carry it, said, and nothing
   *   changed
   */
  previewImageWarp: (id: string, warp: ImageWarp | null) => boolean
  /**
   * Show an image with another progressive stretch **without recording a step**, as its sliders and fields do while they are
   * moved; the caller records the gesture once, at its end, with `commit`.
   * @param id - the image's id
   * @param stretch - how much, from −100 to 100 (percent)
   * @param start - where it starts, from the bottom up, from 0 to 100 (percent)
   * @returns `false` when no image has that id, a value is not a number or the corners cannot carry it, said, and nothing
   *   changed
   */
  previewImageStretch: (id: string, stretch: number, start: number) => boolean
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
  /** What the last refused preview was, so a run of refusals — a slider dragged on — is said once, not at every tick. */
  refusing: { current: string | null }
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
 * « Réinitialiser » on the line: the original back in a merged image's place, or the envelope taken off a bent one.
 * @param base - the line and the store's ways
 * @param id - the image's id
 * @param step - how the step is named
 * @returns the id of the image now in that place, or `null` when there was nothing to reset, said
 */
function resetOf(base: ImageBase, id: string, step: HistoryStep): string | null {
  const { images } = base.current()
  const held = images.find((each) => each.id === id)
  if (held === undefined) {
    console.error(`[Cartographer] no image has the id ${id}; nothing reset.`)
    return null
  }
  const original =
    held.mergedFrom === undefined ? undefined : images.find((each) => each.id === held.mergedFrom)
  if (original !== undefined) {
    const { hidden: _hidden, ...shown } = original
    recordImages(
      base,
      images
        .filter((each) => each.id !== id)
        .map((each) => (each.id === original.id ? shown : each)),
      step
    )
    return original.id
  }
  if (held.warp === undefined) {
    console.warn(
      `[Cartographer] reset declined: "${held.name}" has no envelope and no original to bring back.`
    )
    return null
  }
  // Through the same gate as every writer: a stretched picture its corners carried bent may not be carried flat.
  const flat = withImageWarp(images, id, null)
  if (flat === null) {
    console.warn(
      `[Cartographer] reset declined: "${held.name}" could not be laid flat with its stretch; kept as it was.`
    )
    return null
  }
  recordImages(base, flat, step)
  return id
}

/**
 * Merge an image's transformation, or reset it to what it was before its envelope — each a step of the line.
 * @param base - the line and the store's ways
 * @returns `mergeImage` and `resetEnvelope`
 */
function mergeActions(base: ImageBase): Pick<ImageActions, 'mergeImage' | 'resetEnvelope'> {
  return {
    mergeImage: (oldId, image, step) => {
      const { images } = base.current()
      const place = images.findIndex((held) => held.id === oldId)
      if (place < 0) {
        console.error(`[Cartographer] no image has the id ${oldId}; nothing merged.`)
        return false
      }
      const merged = images[place]
      if (merged?.hidden === true) {
        console.warn(
          `[Cartographer] merge declined: "${merged.name}" is already set aside by a merge.`
        )
        return false
      }
      if (images.some((held) => held.id === image.id)) {
        console.error(
          `[Cartographer] the image id ${image.id} is already in use; "${image.name}" not laid.`
        )
        return false
      }
      const hidden = images.map((held) =>
        held.id === oldId ? { ...held, hidden: true as const } : held
      )
      recordImages(base, [...hidden.slice(0, place + 1), image, ...hidden.slice(place + 1)], step)
      return true
    },
    resetEnvelope: (id, step) => resetOf(base, id, step),
  }
}

/**
 * Lay one image or take one off, lock it, move it in the stacking — each a step of the line.
 * @param base - the line and the store's ways
 * @returns `addImage`, `removeImage`, `setImageLocked` and `restackImage`
 */
function listActions(
  base: ImageBase
): Pick<ImageActions, 'addImage' | 'removeImage' | 'setImageLocked' | 'restackImage'> {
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
      recordImages(base, withoutImage(images, id), step)
      return true
    },
    setImageLocked: (id, locked, step) =>
      recorded(base, withImageLocked(base.current().images, id, locked), step, () => {
        console.warn(`[Cartographer] lock declined: no image ${id}, or it is already so.`)
      }),
    restackImage: (id, move, step) =>
      recorded(base, withImageMoved(base.current().images, id, move), step, () => {
        console.warn(
          `[Cartographer] the move "${move}" of the image ${id} declined: it would change nothing.`
        )
      }),
  }
}

/**
 * Record a new list of images as one step, or say why there is none.
 * @param base - the line and the store's ways
 * @param next - the new list, or `null` when the gesture was declined
 * @param step - how the step is named
 * @param declined - says it, when it was
 * @returns `false` when it was declined
 */
function recorded(
  base: ImageBase,
  next: readonly ReferenceImage[] | null,
  step: HistoryStep,
  declined: () => void
): boolean {
  if (next === null) {
    declined()
    return false
  }
  recordImages(base, next, step)
  return true
}

/**
 * The list with one image taken off, its merge kept whole. A merged image taken off shows its hidden original again. A hidden
 * original taken off hands its own original, if it was merged too, to the image merged from it — so a chain of merges loses
 * one link and nothing reappears — or, at the start of the chain, leaves that image an ordinary one.
 * @param images - the images
 * @param id - the image taken off
 * @returns the new list
 */
function withoutImage(images: readonly ReferenceImage[], id: string): readonly ReferenceImage[] {
  const gone = images.find((held) => held.id === id)
  const setAside = gone?.hidden === true
  return images
    .filter((held) => held.id !== id)
    .map((held) => {
      if (!setAside && held.id === gone?.mergedFrom && held.hidden === true) {
        const { hidden: _hidden, ...shown } = held
        return shown
      }
      if (held.mergedFrom === id) {
        const { mergedFrom: _original, ...plain } = held
        return gone?.mergedFrom === undefined ? plain : { ...plain, mergedFrom: gone.mergedFrom }
      }
      return held
    })
}

/**
 * Show a preview of the images, or decline it, said with a warning — a value the tool declines is an ordinary gesture
 * (`rules/error-handling.md`). A run of refusals of the same thing, a slider dragged on past what the corners carry, is
 * said once: the next accepted preview opens the way to say the next one.
 * @param base - the line and the store's ways
 * @param next - the images with the change made, or `null` when the change was refused
 * @param what - what kind of change, and of which image, for telling one run of refusals from another
 * @param refused - what was asked, for the console when it is refused
 * @returns `false` when it was refused, and nothing changed
 */
function previewed(
  base: ImageBase,
  next: readonly ReferenceImage[] | null,
  what: string,
  refused: string
): boolean {
  if (next === null) {
    if (base.refusing.current !== what) {
      console.warn(`[Cartographer] ${refused}; kept as it was.`)
      base.refusing.current = what
    }
    return false
  }
  base.refusing.current = null
  base.publishImages(next)
  return true
}

/**
 * Put back the images a map was left with: the origin of a line not yet begun, one step otherwise.
 * @param base - the line and the store's ways
 * @param images - the images, back to front
 * @param step - how the step is named, when one is needed
 */
function restored(base: ImageBase, images: readonly ReferenceImage[], step: HistoryStep): void {
  if (images.length === 0) return
  const origin = base.line.rows[0]
  if (base.line.canUndo || origin === undefined) {
    // The page was usable while the images were read: one laid since stays, after the restored ones.
    const kept = new Set(images.map((image) => image.id))
    const laid = base.current().images.filter((image) => !kept.has(image.id))
    recordImages(base, [...images, ...laid], step)
    return
  }
  const next: Edition = { document: base.current().document, images }
  base.line.reset(next, { kind: origin.kind, label: origin.label })
  base.publish(next)
}

/**
 * What changes the images without being a gesture of its own: the previews — an opacity, an envelope, a stretch, the
 * corners — and the images a map was left with, put back once it is open.
 * @param base - the line and the store's ways
 * @returns the four previews and `restoreImages`
 */
function ambientActions(
  base: ImageBase
): Pick<
  ImageActions,
  | 'previewImageOpacity'
  | 'previewImageWarp'
  | 'previewImageStretch'
  | 'previewImageCorners'
  | 'restoreImages'
> {
  return {
    restoreImages: (images, step) => {
      restored(base, images, step)
    },
    previewImageOpacity: (id, opacity) =>
      previewed(
        base,
        withImageOpacity(base.current().images, id, opacity),
        `opacity ${id}`,
        `the image ${id} was given the opacity ${String(opacity)}`
      ),
    previewImageWarp: (id, warp) =>
      previewed(
        base,
        withImageWarp(base.current().images, id, warp),
        `envelope ${id}`,
        `the image ${id} was given the envelope ${JSON.stringify(warp)}`
      ),
    previewImageStretch: (id, stretch, start) =>
      previewed(
        base,
        withImageStretch(base.current().images, id, stretch, start),
        `stretch ${id}`,
        `the image ${id} was given the stretch ${String(stretch)} from ${String(start)}`
      ),
    previewImageCorners: (id, corners) =>
      previewed(
        base,
        withImageCorners(base.current().images, id, corners),
        `corners ${id}`,
        `the image ${id} was given corners ${JSON.stringify(corners)}`
      ),
  }
}

/**
 * The reference images' gestures (CARTO-697): lay one and take one off, merge one and reset it, each a step of the line;
 * the previews, which the caller records at the end of its gesture; and the restoring of what a map was left with.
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
  const base: ImageBase = { line, publish, current, publishImages, refusing: { current: null } }
  return { ...listActions(base), ...mergeActions(base), ...ambientActions(base) }
}
