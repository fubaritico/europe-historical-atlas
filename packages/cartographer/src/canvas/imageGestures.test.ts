import { afterEach, describe, expect, it, vi } from 'vitest'

import { cloneYearDocument } from '@europe-historical-atlas/core/data/yearDocument'
import { placeReferenceImage } from '@europe-historical-atlas/core/editor/referenceImage'

import { openEmptyYear } from '../state/openEmptyYear'
import { createCartographerStore } from '../state/store'

import { imageModeTakes } from './imageGestures'

import type { LiveCanvas } from './liveCanvas'

/**
 * A store on a view of scale 2 at the origin, holding one 100×100 image centred on backdrop (50, 50).
 * @returns the store and the attachment's part the gesture reads
 */
function setup() {
  const store = createCartographerStore({
    edition: { document: openEmptyYear(1100), clone: cloneYearDocument },
    viewport: { viewport: { scale: 2, originX: 0, originY: 0 } },
  })
  const image = placeReferenceImage('a', 'a.png', { width: 200, height: 200 }, [50, 50], 2)
  store.getState().addImage(image, { kind: 'add-image', label: 'open' })
  const it = {
    deps: { store },
    ratio: 1,
    spaceHeld: false,
    swallowedPress: false,
  } as unknown as LiveCanvas
  return { store, it }
}

/**
 * A press at a screen point.
 * @param x - from the canvas's left edge
 * @param y - from its top edge
 * @returns the event
 */
function press(x: number, y: number): MouseEvent {
  const event = new MouseEvent('pointerdown')
  Object.defineProperty(event, 'offsetX', { value: x })
  Object.defineProperty(event, 'offsetY', { value: y })
  return event
}

afterEach(() => {
  vi.restoreAllMocks()
})

/**
 * A key pressed.
 * @param key - the key
 * @param init - the modifiers and the rest
 * @returns the event
 */
function key(key: string, init: KeyboardEventInit = {}): KeyboardEvent {
  return new KeyboardEvent('keydown', { key, ...init })
}

describe('imageModeTakes', () => {
  describe('happy path', () => {
    it('selects the image under the press and takes it', () => {
      const { store, it } = setup()
      store.getState().setImageMode(true)

      expect(imageModeTakes(it, 'pointerdown', press(100, 100))).toBe(true)
      expect(store.getState().selectedImageId).toBe('a')
    })

    it('swallows the release of a press it took, once', () => {
      const { store, it } = setup()
      store.getState().setImageMode(true)
      imageModeTakes(it, 'pointerdown', press(100, 100))

      expect(imageModeTakes(it, 'pointerup', new Event('pointerup'))).toBe(true)
      expect(imageModeTakes(it, 'pointerup', new Event('pointerup'))).toBe(false)
    })
  })

  describe('variants', () => {
    it('lets a press on no image through to the hand’s pan, and selects none', () => {
      const { store, it } = setup()
      store.getState().setImageMode(true)
      store.getState().selectImage('a')

      expect(imageModeTakes(it, 'pointerdown', press(900, 900))).toBe(false)
      expect(store.getState().selectedImageId).toBeNull()
    })

    it('takes a press on no image when another tool is in hand, so nothing is drawn', () => {
      const { store, it } = setup()
      store.getState().setImageMode(true)
      store.getState().selectTool('draw')

      expect(imageModeTakes(it, 'pointerdown', press(900, 900))).toBe(true)
    })

    it('lets a press through with the space held, the hand’s pan whatever the tool', () => {
      const { store, it } = setup()
      store.getState().setImageMode(true)
      store.getState().selectTool('draw')

      expect(imageModeTakes({ ...it, spaceHeld: true }, 'pointerdown', press(900, 900))).toBe(false)
    })

    it('does not take the other pointer events', () => {
      const { store, it } = setup()
      store.getState().setImageMode(true)

      expect(imageModeTakes(it, 'pointermove', new Event('pointermove'))).toBe(false)
    })
  })

  describe('the keys and the double-click', () => {
    it.each([['p'], ['v'], ['Delete'], ['Backspace'], ['Enter']])(
      'takes the key %s, which would change the hidden drawing, and says so',
      (pressed) => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
        const { store, it } = setup()
        store.getState().setImageMode(true)

        expect(imageModeTakes(it, 'keydown', key(pressed))).toBe(true)
        expect(warn).toHaveBeenCalledOnce()
      }
    )

    it.each([
      ['the hand', ' ', {}],
      ['the other side’s preview', 'Alt', { altKey: true }],
      ['a pan', 'ArrowLeft', {}],
      ['a zoom', '+', {}],
      ['an undo', 'z', { metaKey: true }],
      ['a redo', 'z', { ctrlKey: true, shiftKey: true }],
    ])('lets %s through', (_name, pressed, init) => {
      const { store, it } = setup()
      store.getState().setImageMode(true)

      expect(imageModeTakes(it, 'keydown', key(pressed, init))).toBe(false)
    })

    it('takes a command key held with ‹cmd›, a copy or a select-all, the page answers it', () => {
      vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      const { store, it } = setup()
      store.getState().setImageMode(true)

      expect(imageModeTakes(it, 'keydown', key('a', { metaKey: true }))).toBe(true)
    })

    it('says a repeated key once', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      const { store, it } = setup()
      store.getState().setImageMode(true)

      imageModeTakes(it, 'keydown', key('p'))
      imageModeTakes(it, 'keydown', key('p', { repeat: true }))

      expect(warn).toHaveBeenCalledOnce()
    })

    it('takes the double-click, which would open the form of a polity out of sight', () => {
      const { store, it } = setup()
      store.getState().setImageMode(true)

      expect(imageModeTakes(it, 'dblclick', new MouseEvent('dblclick'))).toBe(true)
    })

    it('takes neither a key nor a double-click while the map is being edited', () => {
      const { it } = setup()

      expect(imageModeTakes(it, 'keydown', key('p'))).toBe(false)
      expect(imageModeTakes(it, 'dblclick', new MouseEvent('dblclick'))).toBe(false)
    })
  })

  describe('a release that never came', () => {
    it('does not swallow the release of a later press the mode did not take', () => {
      const { store, it } = setup()
      store.getState().setImageMode(true)
      expect(imageModeTakes(it, 'pointerdown', press(100, 100))).toBe(true)
      // Released outside the canvas: no pointerup reaches it. The mode is left, and a pan begins.
      store.getState().setImageMode(false)

      expect(imageModeTakes(it, 'pointerdown', press(100, 100))).toBe(false)
      expect(imageModeTakes(it, 'pointerup', new Event('pointerup'))).toBe(false)
    })
  })

  describe('edge cases', () => {
    it('takes nothing while the map is being edited', () => {
      const { store, it } = setup()

      expect(imageModeTakes(it, 'pointerdown', press(100, 100))).toBe(false)
      expect(store.getState().selectedImageId).toBeNull()
    })

    it('takes the image laid over the others where two overlap', () => {
      const { store, it } = setup()
      store
        .getState()
        .addImage(placeReferenceImage('b', 'b.png', { width: 100, height: 100 }, [50, 50], 2), {
          kind: 'add-image',
          label: 'open',
        })
      store.getState().setImageMode(true)
      imageModeTakes(it, 'pointerdown', press(100, 100))

      expect(store.getState().selectedImageId).toBe('b')
    })
  })
})
