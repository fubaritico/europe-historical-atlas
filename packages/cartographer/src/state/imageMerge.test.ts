import { afterEach, describe, expect, it, vi } from 'vitest'

import { cloneYearDocument } from '@europe-historical-atlas/core/data/yearDocument'
import { sharedBorderDocument } from '@europe-historical-atlas/core/editor/documentFixtures'
import { placeReferenceImage } from '@europe-historical-atlas/core/editor/referenceImage'

import { UNFRAMED } from '../viewport/viewport'

import { createCartographerStore } from './store'

/*
 * « Fusionner la transformation » and « Réinitialiser » (EHA-703): the merged image takes the original's place in the stack
 * and the original is kept, hidden; a reset brings it back, even merged.
 */

afterEach(() => {
  vi.restoreAllMocks()
})

/**
 * A store on the shared-border fixture.
 * @returns the store
 */
function testStore() {
  return createCartographerStore({
    edition: { document: sharedBorderDocument(), clone: cloneYearDocument },
    viewport: { viewport: UNFRAMED },
  })
}

const STEP = { kind: 'test', label: 'step' }
const ARC = { style: 'arc', axis: 'horizontal', bend: 40 } as const

/**
 * A store holding one bent image.
 * @returns the store
 */
function bent() {
  const store = testStore()
  const plate = placeReferenceImage('a', 'plate.png', { width: 10, height: 10 }, [0, 0], 1)
  store.getState().addImage({ ...plate, warp: ARC }, STEP)
  return store
}

/**
 * A store where the bent image `a` was merged into `b`.
 * @returns the store
 */
function merged() {
  const store = bent()
  const flat = {
    ...placeReferenceImage('b', 'plate (merged)', { width: 10, height: 10 }, [0, 0], 1),
    mergedFrom: 'a',
  }
  store.getState().mergeImage('a', flat, STEP)
  return store
}

describe('mergeImage and resetEnvelope', () => {
  describe('happy path', () => {
    it('lays the merged image after the original, which is kept hidden, as one step', () => {
      const store = bent()
      const rows = store.getState().rows.length
      const flat = {
        ...placeReferenceImage('b', 'plate (merged)', { width: 10, height: 10 }, [0, 0], 1),
        mergedFrom: 'a',
      }
      expect(store.getState().mergeImage('a', flat, STEP)).toBe(true)
      const [original, merged] = store.getState().images
      expect(original?.hidden).toBe(true)
      expect(original?.warp).toEqual(ARC)
      expect(merged?.id).toBe('b')
      expect(store.getState().rows).toHaveLength(rows + 1)
      store.getState().undo()
      expect(store.getState().images).toHaveLength(1)
      expect(store.getState().images[0]?.hidden).toBeUndefined()
    })

    it('takes the envelope off an image still bent', () => {
      const store = bent()
      expect(store.getState().resetEnvelope('a', STEP)).toBe('a')
      expect(store.getState().images[0]?.warp).toBeUndefined()
    })

    it('gives the original back, bent as it was, in place of a merged image', () => {
      const store = bent()
      const flat = {
        ...placeReferenceImage('b', 'plate (merged)', { width: 10, height: 10 }, [0, 0], 1),
        mergedFrom: 'a',
      }
      store.getState().mergeImage('a', flat, STEP)
      expect(store.getState().resetEnvelope('b', STEP)).toBe('a')
      expect(store.getState().images).toHaveLength(1)
      expect(store.getState().images[0]?.hidden).toBeUndefined()
      expect(store.getState().images[0]?.warp).toEqual(ARC)
    })
  })

  describe('managed errors', () => {
    it('refuses an unknown image, or an id already in use, said and unchanged', () => {
      const error = vi.spyOn(console, 'error').mockImplementation(() => undefined)
      const store = bent()
      const flat = placeReferenceImage('a', 'dup', { width: 10, height: 10 }, [0, 0], 1)
      expect(store.getState().mergeImage('nope', flat, STEP)).toBe(false)
      expect(store.getState().mergeImage('a', flat, STEP)).toBe(false)
      expect(store.getState().resetEnvelope('nope', STEP)).toBeNull()
      expect(store.getState().images).toHaveLength(1)
      expect(error).toHaveBeenCalledTimes(3)
    })

    it('declines to reset an image that is neither bent nor merged, said', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      const store = testStore()
      store
        .getState()
        .addImage(placeReferenceImage('a', 'flat', { width: 10, height: 10 }, [0, 0], 1), STEP)
      expect(store.getState().resetEnvelope('a', STEP)).toBeNull()
      expect(warn).toHaveBeenCalledOnce()
    })
  })

  describe('the pair kept whole', () => {
    it('shows the original again when the merged image is taken off, as one step', () => {
      const store = merged()
      expect(store.getState().removeImage('b', STEP)).toBe(true)
      expect(store.getState().images).toHaveLength(1)
      expect(store.getState().images[0]?.id).toBe('a')
      expect(store.getState().images[0]?.hidden).toBeUndefined()
      store.getState().undo()
      expect(store.getState().images[0]?.hidden).toBe(true)
    })

    it('makes the merged image an ordinary one when its original is taken off', () => {
      const store = merged()
      store.getState().removeImage('a', STEP)
      expect(store.getState().images).toHaveLength(1)
      expect(store.getState().images[0]?.mergedFrom).toBeUndefined()
    })

    it('takes one link out of a chain of merges, and shows nothing that was set aside', () => {
      const store = merged()
      const flat = {
        ...placeReferenceImage('c', 'plate (merged twice)', { width: 10, height: 10 }, [0, 0], 1),
        mergedFrom: 'b',
      }
      store.getState().mergeImage('b', flat, STEP)
      store.getState().removeImage('b', STEP)
      const [first, last] = store.getState().images
      expect(first?.hidden).toBe(true)
      expect(last?.mergedFrom).toBe('a')
      expect(store.getState().resetEnvelope('c', STEP)).toBe('a')
    })

    it('declines to merge an original already set aside, with a warning, and changes nothing', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      const store = merged()
      const before = store.getState().images
      const again = { ...placeReferenceImage('c', 'again', { width: 10, height: 10 }, [0, 0], 1) }
      expect(store.getState().mergeImage('a', again, STEP)).toBe(false)
      expect(store.getState().images).toBe(before)
      expect(warn).toHaveBeenCalledOnce()
    })
  })
})
