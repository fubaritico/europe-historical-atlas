import { afterEach, describe, expect, it, vi } from 'vitest'

import { placeReferenceImage } from '@europe-historical-atlas/core/editor/referenceImage'

import { testStore } from '../../canvas/testGestureContext'

import { arrangeWords } from './arrange'
import {
  arrangeImage,
  arrangeSelectedImage,
  arrangeSelectedOfMode,
  toggleImageLock,
} from './arrangeImage'

/** The commands' words, in English. */
const WORDS = arrangeWords('en')

const OPEN = { kind: 'add-image', label: 'open' }

/**
 * A store holding two images, `a` at the back and `b` in front, the images edited.
 * @returns the store
 */
function twoImages() {
  const store = testStore()
  for (const id of ['a', 'b']) {
    store
      .getState()
      .addImage(placeReferenceImage(id, `${id}.png`, { width: 10, height: 10 }, [0, 0], 1), OPEN)
  }
  store.getState().setImageMode(true)
  return store
}

const order = (store: ReturnType<typeof twoImages>) =>
  store.getState().images.map((image) => image.id)

afterEach(() => {
  vi.restoreAllMocks()
})

describe('arrangeImage', () => {
  describe('happy path', () => {
    it('brings an image to the front as one step named for it, and says it', () => {
      const store = twoImages()
      const said = vi.fn()

      expect(arrangeImage(store.getState(), 'a', 'front', said, WORDS)).toBe(true)
      expect(order(store)).toEqual(['b', 'a'])
      expect(store.getState().undoLabel).toBe('bring to front — a.png')
      expect(said).toHaveBeenCalledWith('Bring to Front — a.png')
      store.getState().undo()
      expect(order(store)).toEqual(['a', 'b'])
    })
  })

  describe('managed errors', () => {
    it('says an image already in place, and records nothing', () => {
      vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      const store = twoImages()
      const said = vi.fn()
      const rows = store.getState().rows.length

      expect(arrangeImage(store.getState(), 'b', 'front', said, WORDS)).toBe(false)
      expect(store.getState().rows).toHaveLength(rows)
      expect(said).toHaveBeenCalledWith('Bring to Front — b.png: already in place')
    })

    it('says that no image is selected, for the keys and the menu', () => {
      vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      const store = twoImages()
      const said = vi.fn()

      arrangeSelectedImage(store.getState(), 'back', said, WORDS)
      expect(said).toHaveBeenCalledWith('Select an image to send to back')
    })
  })

  describe('variants', () => {
    it('moves the image selected in the images’ mode, the territory selected otherwise', () => {
      const store = twoImages()
      store.getState().selectImage('b')

      arrangeSelectedOfMode(store.getState(), 'back', vi.fn(), WORDS)
      expect(order(store)).toEqual(['b', 'a'])

      vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      store.getState().setImageMode(false)
      const said = vi.fn()
      arrangeSelectedOfMode(store.getState(), 'front', said, WORDS)
      expect(order(store)).toEqual(['b', 'a'])
      expect(said).toHaveBeenCalledWith('Select a territory to bring to front')
    })

    it('locks an image, then unlocks it, each a step named for it', () => {
      const store = twoImages()

      expect(toggleImageLock(store.getState(), 'a', WORDS)).toBe(true)
      expect(store.getState().images[0]?.locked).toBe(true)
      expect(store.getState().undoLabel).toBe('lock the image a.png')
      toggleImageLock(store.getState(), 'a', WORDS)
      expect(store.getState().images[0]?.locked).toBeUndefined()
      expect(store.getState().undoLabel).toBe('unlock the image a.png')
    })
  })

  // L4: N/A — the store refuses what the commands check, and each refusal is a managed one above.

  describe('edge cases', () => {
    it('locks nothing for an image nobody holds, and says it', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      const store = twoImages()

      expect(toggleImageLock(store.getState(), 'zz', WORDS)).toBe(false)
      expect(warn).toHaveBeenCalledOnce()
    })
  })
})
