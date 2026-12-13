import { describe, expect, it, vi } from 'vitest'

import { placeReferenceImage } from '@europe-historical-atlas/core/editor/referenceImage'

import { testStore } from '../../../../canvas/testGestureContext'

import { menuGestures } from './menuGestures'

import type { HistoryRelay } from '../../../../canvas/history/historyRelay'

/**
 * The gestures over a real store and a history relay that records what it is asked.
 * @returns the store, the relay's run and the gestures
 */
function setup() {
  const store = testStore()
  const run = vi.fn(() => true)
  const history = { register: vi.fn(), run } as unknown as HistoryRelay
  return { store, run, gestures: menuGestures(store, history, { onResult: vi.fn(), locale: 'en' }) }
}

describe('menuGestures', () => {
  describe('happy path', () => {
    it('asks the canvas’s history, never the store, to undo and to redo', () => {
      const { run, gestures } = setup()
      gestures.onUndo()
      gestures.onRedo()

      expect(run.mock.calls).toEqual([['undo'], ['redo']])
    })

    it('ticks and unticks the autosave copies', () => {
      const { store, gestures } = setup()
      gestures.onToggleAutosaveCopies()
      expect(store.getState().keepAutosaveCopies).toBe(true)
      gestures.onToggleAutosaveCopies()
      expect(store.getState().keepAutosaveCopies).toBe(false)
    })
  })

  describe('the images’ mode', () => {
    it('enters it with the hand in hand, so a press draws nothing', () => {
      const { store, gestures } = setup()
      store.getState().selectTool('draw')
      gestures.onToggleImageMode()

      expect(store.getState().imageMode).toBe(true)
      expect(store.getState().tool).toBe('navigate')
    })

    it('leaves it, keeping the hand', () => {
      const { store, gestures } = setup()
      gestures.onToggleImageMode()
      gestures.onToggleImageMode()

      expect(store.getState().imageMode).toBe(false)
      expect(store.getState().tool).toBe('navigate')
    })

    it('drops the selection on leaving', () => {
      const { store, gestures } = setup()
      gestures.onToggleImageMode()
      store.getState().selectImage('a')
      gestures.onToggleImageMode()

      expect(store.getState().selectedImageId).toBeNull()
    })
  })

  // L3, L4, L5: N/A — four forwards to the store and the relay; their refusals are the slices' own, tested there.

  describe('the image selected (CARTO-708)', () => {
    it('locks the image selected, and moves it in the stacking, saying the move', () => {
      const store = testStore()
      for (const id of ['a', 'b']) {
        store
          .getState()
          .addImage(placeReferenceImage(id, `${id}.png`, { width: 10, height: 10 }, [0, 0], 1), {
            kind: 'add-image',
            label: 'open',
          })
      }
      store.getState().setImageMode(true)
      store.getState().selectImage('a')
      const onResult = vi.fn()
      const history = { register: vi.fn(), run: vi.fn() } as unknown as HistoryRelay
      const gestures = menuGestures(store, history, { onResult, locale: 'en' })

      gestures.onToggleImageLock()
      expect(store.getState().images[0]?.locked).toBe(true)
      gestures.onArrangeImage('front')
      expect(store.getState().images.map((image) => image.id)).toEqual(['b', 'a'])
      expect(onResult).toHaveBeenCalledWith('Bring to Front — a.png')
    })

    it('locks nothing with no image selected, and says it', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      const { gestures } = setup()

      gestures.onToggleImageLock()
      expect(warn).toHaveBeenCalledOnce()
      warn.mockRestore()
    })
  })
})
