import { afterEach, describe, expect, it, vi } from 'vitest'

import { cloneYearDocument } from '@europe-historical-atlas/core/data/yearDocument'
import { sharedBorderDocument } from '@europe-historical-atlas/core/editor/documentFixtures'
import { placeReferenceImage } from '@europe-historical-atlas/core/editor/referenceImage'

import { UNFRAMED } from '../viewport/viewport'

import { openEmptyYear } from './openEmptyYear'
import { createCartographerStore } from './store'

import type { HistoryStep } from '@europe-historical-atlas/core/editor/history'

const ADD: HistoryStep = { kind: 'add-image', label: 'open the image' }
const REMOVE: HistoryStep = { kind: 'remove-image', label: 'remove the image' }
const MOVE: HistoryStep = { kind: 'move-anchor', label: 'move anchor' }

afterEach(() => {
  vi.restoreAllMocks()
})

/**
 * A store on the shared-border fixture.
 * @returns the store
 */
function store() {
  return createCartographerStore({
    edition: { document: sharedBorderDocument(), clone: cloneYearDocument },
    viewport: { viewport: UNFRAMED },
  })
}

/**
 * An image placed at the origin.
 * @param id - its id
 * @returns the image
 */
function image(id: string) {
  return placeReferenceImage(id, `${id}.png`, { width: 100, height: 50 }, [0, 0], 1)
}

/**
 * The ids of the images in a store, back to front.
 * @param shared - the store
 * @returns the ids
 */
function ids(shared: ReturnType<typeof store>): string[] {
  return shared.getState().images.map((held) => held.id)
}

describe('reference images in the edition', () => {
  describe('happy path', () => {
    it('opens with no image', () => {
      expect(store().getState().images).toEqual([])
    })

    it('lays an image as a step of the history, named by the caller', () => {
      const shared = store()
      expect(shared.getState().addImage(image('a'), ADD)).toBe(true)

      expect(ids(shared)).toEqual(['a'])
      expect(shared.getState().undoLabel).toBe('open the image')
    })

    it('takes the image off when the step is undone, and lays it again on redo', () => {
      const shared = store()
      shared.getState().addImage(image('a'), ADD)

      shared.getState().undo()
      expect(ids(shared)).toEqual([])
      expect(shared.getState().canRedo).toBe(true)

      shared.getState().redo()
      expect(ids(shared)).toEqual(['a'])
    })
  })

  describe('variants', () => {
    it('keeps the images back to front', () => {
      const shared = store()
      shared.getState().addImage(image('a'), ADD)
      shared.getState().addImage(image('b'), ADD)

      expect(ids(shared)).toEqual(['a', 'b'])
    })

    it('takes an image off as a step, and an undo brings it back in its place', () => {
      const shared = store()
      shared.getState().addImage(image('a'), ADD)
      shared.getState().addImage(image('b'), ADD)
      shared.getState().removeImage('a', REMOVE)
      expect(ids(shared)).toEqual(['b'])

      shared.getState().undo()
      expect(ids(shared)).toEqual(['a', 'b'])
    })

    it('goes back through the history in the order things were done, drawing and images alike', () => {
      const shared = store()
      shared.getState().addImage(image('a'), ADD)
      shared.getState().commit(MOVE)
      shared.getState().addImage(image('b'), ADD)

      shared.getState().undo()
      expect(ids(shared)).toEqual(['a'])
      shared.getState().undo()
      expect(ids(shared)).toEqual(['a'])
      shared.getState().undo()
      expect(ids(shared)).toEqual([])
    })

    it('reaches a row of the history with the images it held', () => {
      const shared = store()
      shared.getState().addImage(image('a'), ADD)
      shared.getState().addImage(image('b'), ADD)

      shared.getState().goTo(1)

      expect(ids(shared)).toEqual(['a'])
    })

    it('leaves the document as it was when only an image changes', () => {
      const shared = store()
      const document = shared.getState().document
      const anchors = JSON.stringify(document.anchors)
      shared.getState().addImage(image('a'), ADD)
      shared.getState().undo()

      expect(JSON.stringify(shared.getState().document.anchors)).toBe(anchors)
    })
  })

  describe('opacity of an image', () => {
    it('is shown at once, with no step recorded and the version left alone', () => {
      const shared = store()
      shared.getState().addImage(image('a'), ADD)
      const { rows, version } = shared.getState()

      expect(shared.getState().previewImageOpacity('a', 40)).toBe(true)

      expect(shared.getState().images[0]?.opacity).toBe(40)
      expect(shared.getState().rows).toBe(rows)
      expect(shared.getState().version).toBe(version)
    })

    it('becomes one step when the gesture is recorded, and an undo gives the opacity back', () => {
      const shared = store()
      shared.getState().addImage(image('a'), ADD)
      shared.getState().previewImageOpacity('a', 60)
      shared.getState().previewImageOpacity('a', 30)
      shared.getState().commit({ kind: 'image-opacity', label: 'set the opacity' })

      expect(shared.getState().undoLabel).toBe('set the opacity')
      shared.getState().undo()
      expect(shared.getState().images[0]?.opacity).toBe(100)
      shared.getState().redo()
      expect(shared.getState().images[0]?.opacity).toBe(30)
    })

    it('refuses an unknown id and a value that is no number, says so, and changes nothing', () => {
      const error = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      const shared = store()
      shared.getState().addImage(image('a'), ADD)

      expect(shared.getState().previewImageOpacity('zz', 40)).toBe(false)
      expect(shared.getState().previewImageOpacity('a', Number.NaN)).toBe(false)
      expect(shared.getState().images[0]?.opacity).toBe(100)
      expect(error).toHaveBeenCalledTimes(2)
    })
  })

  describe('the envelope and the corners of an image (EHA-699)', () => {
    const ARC = { style: 'arc', axis: 'horizontal', bend: 40 } as const
    const SKEWED = [
      [10, 0],
      [90, 0],
      [100, 50],
      [0, 50],
    ] as const

    it('shows an envelope or moved corners at once, recording nothing and leaving the version', () => {
      const shared = store()
      shared.getState().addImage(image('a'), ADD)
      const { rows, version } = shared.getState()

      expect(shared.getState().previewImageWarp('a', ARC)).toBe(true)
      expect(shared.getState().previewImageCorners('a', SKEWED)).toBe(true)

      expect(shared.getState().images[0]?.warp).toEqual(ARC)
      expect(shared.getState().images[0]?.corners).toEqual(SKEWED)
      expect(shared.getState().rows).toBe(rows)
      expect(shared.getState().version).toBe(version)
    })

    it('becomes one step when recorded, and an undo gives the flat image back', () => {
      const shared = store()
      shared.getState().addImage(image('a'), ADD)
      const corners = shared.getState().images[0]?.corners
      shared.getState().previewImageWarp('a', ARC)
      shared.getState().previewImageWarp('a', { ...ARC, bend: 70 })
      shared.getState().commit({ kind: 'image-warp', label: 'warp' })

      expect(shared.getState().undoLabel).toBe('warp')
      shared.getState().undo()
      expect(shared.getState().images[0]?.warp).toBeUndefined()
      expect(shared.getState().images[0]?.corners).toEqual(corners)
      shared.getState().redo()
      expect(shared.getState().images[0]?.warp).toEqual({ ...ARC, bend: 70 })
    })

    it('takes back stacked transformations one at a time, each to what it was before', () => {
      const shared = store()
      shared.getState().addImage(image('a'), ADD)
      const flat = shared.getState().images[0]?.corners
      shared.getState().previewImageCorners('a', SKEWED)
      shared.getState().commit({ kind: 'image-reshape', label: 'reshape' })
      shared.getState().previewImageWarp('a', ARC)
      shared.getState().commit({ kind: 'image-warp', label: 'warp' })
      shared.getState().previewImageWarp('a', { ...ARC, bend: 70 })
      shared.getState().commit({ kind: 'image-warp', label: 'warp again' })

      shared.getState().undo()
      expect(shared.getState().images[0]?.warp).toEqual(ARC)
      expect(shared.getState().images[0]?.corners).toEqual(SKEWED)
      shared.getState().undo()
      expect(shared.getState().images[0]?.warp).toBeUndefined()
      expect(shared.getState().images[0]?.corners).toEqual(SKEWED)
      shared.getState().undo()
      expect(shared.getState().images[0]?.corners).toEqual(flat)
    })

    it('flattens an image with null', () => {
      const shared = store()
      shared.getState().addImage(image('a'), ADD)
      shared.getState().previewImageWarp('a', ARC)
      shared.getState().previewImageWarp('a', null)

      expect(shared.getState().images[0]?.warp).toBeUndefined()
    })

    it('refuses an unknown id, a value that is no number and corners that fold, says so, and changes nothing', () => {
      const error = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      const shared = store()
      shared.getState().addImage(image('a'), ADD)
      const folded = [
        [0, 0],
        [100, 0],
        [0, 50],
        [100, 50],
      ] as const

      expect(shared.getState().previewImageWarp('zz', ARC)).toBe(false)
      expect(shared.getState().previewImageWarp('a', { ...ARC, bend: Number.NaN })).toBe(false)
      expect(shared.getState().previewImageCorners('a', folded)).toBe(false)
      expect(shared.getState().previewImageCorners('zz', SKEWED)).toBe(false)
      expect(shared.getState().images[0]?.warp).toBeUndefined()
      expect(error).toHaveBeenCalledTimes(4)
    })

    it('says a run of the same refusal once — a slider dragged on past what the corners carry — and the next run again', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      const shared = store()
      shared.getState().addImage(image('a'), ADD)
      const nan = { ...ARC, bend: Number.NaN }

      shared.getState().previewImageWarp('a', nan)
      shared.getState().previewImageWarp('a', nan)
      shared.getState().previewImageWarp('a', nan)
      expect(warn).toHaveBeenCalledTimes(1)
      expect(shared.getState().previewImageWarp('a', ARC)).toBe(true)
      shared.getState().previewImageWarp('a', nan)
      expect(warn).toHaveBeenCalledTimes(2)
    })

    it('keeps where the stretch starts when the stretch goes through 0', () => {
      const shared = store()
      shared.getState().addImage(image('a'), ADD)

      expect(shared.getState().previewImageStretch('a', 0, 40)).toBe(true)
      expect(shared.getState().images[0]?.stretchStart).toBe(40)
      expect(shared.getState().images[0]?.stretch).toBeUndefined()
      shared.getState().previewImageStretch('a', 30, 40)
      shared.getState().previewImageStretch('a', 0, 40)
      shared.getState().previewImageStretch('a', -20, 40)
      expect(shared.getState().images[0]).toMatchObject({ stretch: -20, stretchStart: 40 })
    })
  })

  describe('restoring the images a map was left with', () => {
    const RESTORE: HistoryStep = { kind: 'restore-images', label: 'reopen the images' }

    it('makes them the origin of a line still at its origin: an undo never takes them off', () => {
      const shared = store()
      shared.getState().restoreImages([image('a'), image('b')], RESTORE)

      expect(ids(shared)).toEqual(['a', 'b'])
      expect(shared.getState().canUndo).toBe(false)
      shared.getState().commit(MOVE)
      shared.getState().undo()
      expect(ids(shared)).toEqual(['a', 'b'])
    })

    it('keeps the label the origin had', () => {
      const shared = store()
      const origin = shared.getState().rows[0]?.label
      shared.getState().restoreImages([image('a')], RESTORE)

      expect(shared.getState().rows[0]?.label).toBe(origin)
    })

    it('lays them as one step when the author has already begun', () => {
      const shared = store()
      shared.getState().commit(MOVE)
      shared.getState().restoreImages([image('a')], RESTORE)

      expect(ids(shared)).toEqual(['a'])
      expect(shared.getState().undoLabel).toBe('reopen the images')
      shared.getState().undo()
      expect(ids(shared)).toEqual([])
    })

    it('keeps an image laid while the others were being read, after them, and undoes only the restore', () => {
      const shared = store()
      shared.getState().addImage(image('x'), ADD)
      shared.getState().restoreImages([image('a'), image('b')], RESTORE)

      expect(ids(shared)).toEqual(['a', 'b', 'x'])
      shared.getState().undo()
      expect(ids(shared)).toEqual(['x'])
    })

    it('does not lay twice an image the restore brings under the id of one already laid', () => {
      const shared = store()
      shared.getState().addImage(image('a'), ADD)
      shared.getState().restoreImages([image('a'), image('b')], RESTORE)

      expect(ids(shared)).toEqual(['a', 'b'])
    })

    it('does nothing for no image', () => {
      const shared = store()
      const version = shared.getState().version
      shared.getState().restoreImages([], RESTORE)

      expect(shared.getState().version).toBe(version)
    })
  })

  describe('managed errors', () => {
    it('refuses an id already in use, says so, and records nothing', () => {
      const error = vi.spyOn(console, 'error').mockImplementation(() => undefined)
      const shared = store()
      shared.getState().addImage(image('a'), ADD)
      const rows = shared.getState().rows.length

      expect(shared.getState().addImage(image('a'), ADD)).toBe(false)
      expect(ids(shared)).toEqual(['a'])
      expect(shared.getState().rows).toHaveLength(rows)
      expect(error).toHaveBeenCalledOnce()
    })

    it('refuses to take off an id nobody holds, says so, and records nothing', () => {
      const error = vi.spyOn(console, 'error').mockImplementation(() => undefined)
      const shared = store()
      shared.getState().addImage(image('a'), ADD)
      const rows = shared.getState().rows.length

      expect(shared.getState().removeImage('zz', REMOVE)).toBe(false)
      expect(shared.getState().rows).toHaveLength(rows)
      expect(error).toHaveBeenCalledOnce()
    })
  })

  describe('edge cases', () => {
    it('lays no image on a map opened afterwards', () => {
      const shared = store()
      shared.getState().addImage(image('a'), ADD)

      shared.getState().open(openEmptyYear(1200))

      expect(shared.getState().images).toEqual([])
      expect(shared.getState().canUndo).toBe(false)
    })

    it('forgets the images laid after a step that is then redone over', () => {
      const shared = store()
      shared.getState().commit(MOVE)
      shared.getState().addImage(image('a'), ADD)
      shared.getState().undo()
      shared.getState().commit(MOVE)

      expect(shared.getState().canRedo).toBe(false)
      expect(ids(shared)).toEqual([])
    })
  })
})
