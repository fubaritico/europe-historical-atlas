import { afterEach, describe, expect, it, vi } from 'vitest'

import { cloneYearDocument } from '@europe-historical-atlas/core/data/yearDocument'

import { UNFRAMED } from '../viewport/viewport'

import { openEmptyYear } from './openEmptyYear'
import { createCartographerStore } from './store'

afterEach(() => {
  vi.restoreAllMocks()
})

/**
 * A store on an empty 1100.
 * @returns the store
 */
function store() {
  return createCartographerStore({
    edition: { document: openEmptyYear(1100), clone: cloneYearDocument },
    viewport: { viewport: UNFRAMED },
  })
}

describe('image mode slice', () => {
  describe('happy path', () => {
    it('opens on the map being edited, nothing selected', () => {
      const shared = store()
      expect(shared.getState().imageMode).toBe(false)
      expect(shared.getState().selectedImageId).toBeNull()
    })

    it('enters the mode, and selects an image in it', () => {
      const shared = store()
      shared.getState().setImageMode(true)
      shared.getState().selectImage('a')

      expect(shared.getState().imageMode).toBe(true)
      expect(shared.getState().selectedImageId).toBe('a')
    })
  })

  describe('variants', () => {
    it('drops the selection on leaving the mode', () => {
      const shared = store()
      shared.getState().setImageMode(true)
      shared.getState().selectImage('a')
      shared.getState().setImageMode(false)

      expect(shared.getState().selectedImageId).toBeNull()
    })

    it('selects none with null', () => {
      const shared = store()
      shared.getState().setImageMode(true)
      shared.getState().selectImage('a')
      shared.getState().selectImage(null)

      expect(shared.getState().selectedImageId).toBeNull()
    })

    it('is out of the undo line: neither entering the mode nor selecting is a step', () => {
      const shared = store()
      const rows = shared.getState().rows.length
      shared.getState().setImageMode(true)
      shared.getState().selectImage('a')

      expect(shared.getState().rows).toHaveLength(rows)
      expect(shared.getState().canUndo).toBe(false)
    })
  })

  describe('managed errors', () => {
    it('refuses a selection outside the mode, says so, and selects nothing', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      const shared = store()
      shared.getState().selectImage('a')

      expect(shared.getState().selectedImageId).toBeNull()
      expect(warn).toHaveBeenCalledOnce()
    })

    it('lets the selection be cleared outside the mode without a word', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      store().getState().selectImage(null)

      expect(warn).not.toHaveBeenCalled()
    })
  })
})
