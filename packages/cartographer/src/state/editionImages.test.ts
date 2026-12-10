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
