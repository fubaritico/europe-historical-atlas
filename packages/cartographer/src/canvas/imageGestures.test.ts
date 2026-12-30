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
    deps: {
      store,
      words: () => ({
        t: (key: string, values?: { name: string }) => `${key} ${values?.name ?? ''}`,
      }),
    },
    ratio: 1,
    spaceHeld: false,
    swallowedPress: false,
    imageDrag: null,
    imageCursor: null,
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

/**
 * A pointer event at a screen point.
 * @param type - its type
 * @param x - from the canvas's left edge
 * @param y - from its top edge
 * @param init - the modifiers
 * @returns the event
 */
function pointer(type: string, x: number, y: number, init: MouseEventInit = {}): MouseEvent {
  const event = new MouseEvent(type, init)
  Object.defineProperty(event, 'offsetX', { value: x })
  Object.defineProperty(event, 'offsetY', { value: y })
  return event
}

// The image: its corners (0,0) to (100,100) on the backdrop; the view's scale 2, so (0,0) to (200,200) on screen.
/**
 * The setup, the images' mode on.
 * @returns the store and the attachment
 */
function inMode() {
  const shared = setup()
  shared.store.getState().setImageMode(true)
  return shared
}

describe('dragging an image (EHA-699)', () => {
  describe('happy path', () => {
    it('carries the image with the pointer, shown at once and recorded once at the release', () => {
      const { store, it } = inMode()
      const rows = store.getState().rows.length
      imageModeTakes(it, 'pointerdown', pointer('pointerdown', 100, 100))

      expect(imageModeTakes(it, 'pointermove', pointer('pointermove', 120, 110))).toBe(true)
      expect(store.getState().images[0]?.corners[0]).toEqual([10, 5])
      expect(store.getState().rows).toHaveLength(rows)

      imageModeTakes(it, 'pointermove', pointer('pointermove', 140, 120))
      imageModeTakes(it, 'pointerup', new Event('pointerup'))

      expect(store.getState().images[0]?.corners[0]).toEqual([20, 10])
      expect(store.getState().rows).toHaveLength(rows + 1)
      expect(store.getState().undoLabel).toBe('stepImageMove a.png')
    })

    it('scales the selected image by a corner’s handle, its proportions kept, from the opposite corner', () => {
      const { store, it } = inMode()
      store.getState().selectImage('a')
      imageModeTakes(it, 'pointerdown', pointer('pointerdown', 198, 198))
      imageModeTakes(it, 'pointermove', pointer('pointermove', 240, 220))
      imageModeTakes(it, 'pointerup', new Event('pointerup'))

      const corners = store.getState().images[0]?.corners ?? []
      const expected = [
        [0, 0],
        [115, 0],
        [115, 115],
        [0, 115],
      ]
      corners.forEach((corner, index) => {
        expect(corner[0]).toBeCloseTo(expected[index]?.[0] ?? Number.NaN, 9)
        expect(corner[1]).toBeCloseTo(expected[index]?.[1] ?? Number.NaN, 9)
      })
      expect(store.getState().undoLabel).toBe('stepImageScale a.png')
    })

    it('reshapes it freely, a corner alone, with ‹alt› held at the press', () => {
      const { store, it } = inMode()
      store.getState().selectImage('a')
      imageModeTakes(it, 'pointerdown', pointer('pointerdown', 198, 198, { altKey: true }))
      imageModeTakes(it, 'pointermove', pointer('pointermove', 240, 220))
      imageModeTakes(it, 'pointerup', new Event('pointerup'))

      expect(store.getState().images[0]?.corners).toEqual([
        [0, 0],
        [100, 0],
        [120, 110],
        [0, 100],
      ])
      expect(store.getState().undoLabel).toBe('stepImageCorner a.png')
    })

    it('stretches the width alone from the middle of the right side, the height and the left side staying', () => {
      const { store, it } = inMode()
      store.getState().selectImage('a')
      imageModeTakes(it, 'pointerdown', pointer('pointerdown', 198, 100))
      imageModeTakes(it, 'pointermove', pointer('pointermove', 300, 20))
      imageModeTakes(it, 'pointerup', new Event('pointerup'))

      expect(store.getState().images[0]?.corners).toEqual([
        [0, 0],
        [150, 0],
        [150, 100],
        [0, 100],
      ])
      expect(store.getState().undoLabel).toBe('stepImageStretch a.png')
    })

    it('stretches the height alone from the middle of the top side', () => {
      const { store, it } = inMode()
      store.getState().selectImage('a')
      imageModeTakes(it, 'pointerdown', pointer('pointerdown', 100, 2))
      imageModeTakes(it, 'pointermove', pointer('pointermove', 400, -100))
      imageModeTakes(it, 'pointerup', new Event('pointerup'))

      expect(store.getState().images[0]?.corners).toEqual([
        [0, -50],
        [100, -50],
        [100, 100],
        [0, 100],
      ])
    })

    it('turns the selected image about its centre from just outside a corner', () => {
      const { store, it } = inMode()
      store.getState().selectImage('a')
      imageModeTakes(it, 'pointerdown', pointer('pointerdown', 216, 216))
      imageModeTakes(it, 'pointermove', pointer('pointermove', -16, 216))
      imageModeTakes(it, 'pointerup', new Event('pointerup'))

      const [first] = store.getState().images[0]?.corners ?? []
      expect(first?.[0]).toBeCloseTo(100, 6)
      expect(first?.[1]).toBeCloseTo(0, 6)
      expect(store.getState().undoLabel).toBe('stepImageRotate a.png')
    })

    it('gives the image back with an undo', () => {
      const { store, it } = inMode()
      imageModeTakes(it, 'pointerdown', pointer('pointerdown', 100, 100))
      imageModeTakes(it, 'pointermove', pointer('pointermove', 120, 110))
      imageModeTakes(it, 'pointerup', new Event('pointerup'))
      store.getState().undo()

      expect(store.getState().images[0]?.corners[0]).toEqual([0, 0])
    })
  })

  describe('variants', () => {
    it('records no step for a click that moved nothing', () => {
      const { store, it } = inMode()
      const rows = store.getState().rows.length
      imageModeTakes(it, 'pointerdown', pointer('pointerdown', 100, 100))
      imageModeTakes(it, 'pointerup', new Event('pointerup'))

      expect(store.getState().rows).toHaveLength(rows)
    })

    it('takes no pointer move while nothing is held', () => {
      const { it } = inMode()

      expect(imageModeTakes(it, 'pointermove', pointer('pointermove', 50, 50))).toBe(false)
    })

    it('puts the image back, and records nothing, when the browser cancels the press', () => {
      const { store, it } = inMode()
      const rows = store.getState().rows.length
      imageModeTakes(it, 'pointerdown', pointer('pointerdown', 100, 100))
      imageModeTakes(it, 'pointermove', pointer('pointermove', 140, 140))
      imageModeTakes(it, 'pointercancel', new Event('pointercancel'))

      expect(store.getState().images[0]?.corners[0]).toEqual([0, 0])
      expect(store.getState().rows).toHaveLength(rows)
    })

    it('does not move an image that is not the one the press was on', () => {
      const { store, it } = inMode()
      imageModeTakes(it, 'pointerdown', pointer('pointerdown', 900, 900))

      expect(imageModeTakes(it, 'pointermove', pointer('pointermove', 920, 920))).toBe(false)
      expect(store.getState().images[0]?.corners[0]).toEqual([0, 0])
    })
  })

  describe('edge cases', () => {
    it('turns nothing from outside the ring, nor for an image that is not selected', () => {
      const { store, it } = inMode()
      store.getState().selectImage('a')

      expect(imageModeTakes(it, 'pointerdown', pointer('pointerdown', 300, 300))).toBe(false)
      expect(it.imageDrag).toBeNull()
      store.getState().selectImage(null)
      imageModeTakes(it, 'pointerdown', pointer('pointerdown', 216, 216))
      expect(it.imageDrag).toBeNull()
    })

    it('takes no handle of a locked image, even selected, and a press on it goes through (CARTO-708)', () => {
      const { store, it } = inMode()
      store.getState().selectImage('a')
      store.getState().setImageLocked('a', true, { kind: 'lock-image', label: 'lock' })

      expect(imageModeTakes(it, 'pointerdown', pointer('pointerdown', 198, 198))).toBe(false)
      expect(imageModeTakes(it, 'pointerdown', pointer('pointerdown', 100, 100))).toBe(false)
      expect(it.imageDrag).toBeNull()
    })

    it('takes no handle of the hidden original of a merge, even selected', () => {
      const { store, it } = inMode()
      store.getState().selectImage('a')
      const far = placeReferenceImage('m', 'm.png', { width: 20, height: 20 }, [900, 900], 2)
      store
        .getState()
        .mergeImage('a', { ...far, mergedFrom: 'a' }, { kind: 'bake-image', label: 'merge' })

      expect(imageModeTakes(it, 'pointerdown', pointer('pointerdown', 198, 198))).toBe(false)
      expect(it.imageDrag).toBeNull()
    })

    it('leaves the image as it was, and says so once, for a freely dragged corner past the others', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      const { store, it } = inMode()
      const rows = store.getState().rows.length
      store.getState().selectImage('a')
      imageModeTakes(it, 'pointerdown', pointer('pointerdown', 198, 198, { altKey: true }))
      imageModeTakes(it, 'pointermove', pointer('pointermove', -40, -40))
      imageModeTakes(it, 'pointermove', pointer('pointermove', -60, -60))
      imageModeTakes(it, 'pointerup', new Event('pointerup'))

      expect(store.getState().images[0]?.corners[2]).toEqual([100, 100])
      expect(store.getState().rows).toHaveLength(rows)
      expect(warn).toHaveBeenCalledOnce()
    })

    it('forgets a drag whose release never came when the next press begins', () => {
      const { store, it } = inMode()
      imageModeTakes(it, 'pointerdown', pointer('pointerdown', 100, 100))
      imageModeTakes(it, 'pointerdown', pointer('pointerdown', 900, 900))

      expect(it.imageDrag).toBeNull()
      expect(imageModeTakes(it, 'pointermove', pointer('pointermove', 920, 920))).toBe(false)
      expect(store.getState().images[0]?.corners[0]).toEqual([0, 0])
    })
  })
})

/**
 * The cursor the pointer would show over a screen point, the selected image 'a' laid on backdrop (0,0)–(100,100).
 * @param x - from the canvas's left edge
 * @param y - from its top edge
 * @param init - the modifiers
 * @param selected - whether the image is selected
 * @returns the cursor, or `null` for the canvas's own
 */
function over(x: number, y: number, init: MouseEventInit = {}, selected = true) {
  const { store, it } = setup()
  store.getState().setImageMode(true)
  if (selected) store.getState().selectImage('a')
  imageModeTakes(it, 'pointermove', pointer('pointermove', x, y, init))
  return it.imageCursor
}

describe('the cursor over the images (EHA-699)', () => {
  it('shows the move cursor over the body of an image', () => {
    expect(over(100, 100)).toBe('move')
    expect(over(100, 100, {}, false)).toBe('move')
  })

  it('shows the resize arrow of the diagonal a handle lies on, top-left and bottom-right alike', () => {
    expect(over(2, 2)).toBe('nwse-resize')
    expect(over(198, 198)).toBe('nwse-resize')
    expect(over(198, 2)).toBe('nesw-resize')
    expect(over(2, 198)).toBe('nesw-resize')
  })

  it('shows the arrow of its own axis over the middle of a side', () => {
    expect(over(100, 2)).toBe('ns-resize')
    expect(over(198, 100)).toBe('ew-resize')
  })

  it('shows the cross over a handle with ‹alt› held, which reshapes it', () => {
    expect(over(198, 198, { altKey: true })).toBe('crosshair')
  })

  it('shows the turn just outside a corner of the selected image, and nothing from afar', () => {
    expect(over(216, 216)).toMatch(/^url\(.*\) 16 16, grab$/)
    expect(over(300, 300)).toBeNull()
  })

  it('shows no handle for an image that is not selected, nor the turn', () => {
    expect(over(2, 2, {}, false)).toBe('move')
    expect(over(216, 216, {}, false)).toBeNull()
  })

  it('keeps the cursor of the drag while it is held, the pointer wherever it goes', () => {
    const { store, it } = setup()
    store.getState().setImageMode(true)
    store.getState().selectImage('a')
    imageModeTakes(it, 'pointerdown', pointer('pointerdown', 198, 198))
    imageModeTakes(it, 'pointermove', pointer('pointermove', 400, 400))

    expect(it.imageCursor).toBe('nwse-resize')
  })

  it('leaves the canvas’s own cursors alone outside the images’ mode', () => {
    const { it } = setup()
    imageModeTakes(it, 'pointermove', pointer('pointermove', 100, 100))

    expect(it.imageCursor).toBeNull()
  })
})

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

    it('takes the double-click, which would open the form of a territory out of sight', () => {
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
