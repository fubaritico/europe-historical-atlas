import { afterEach, describe, expect, it, vi } from 'vitest'

import { cloneYearDocument } from '@europe-historical-atlas/core/data/yearDocument'
import { placeReferenceImage } from '@europe-historical-atlas/core/editor/referenceImage'

import { openEmptyYear } from '../state/openEmptyYear'
import { createCartographerStore } from '../state/store'

import { listener } from './surfaceListener'

import type { LiveCanvas } from './liveCanvas'

afterEach(() => {
  vi.restoreAllMocks()
})

/**
 * A real node and a real store, one image on the map, and the listener over them.
 * @returns the pieces the tests drive
 */
function setup() {
  const store = createCartographerStore({
    edition: { document: openEmptyYear(1100), clone: cloneYearDocument },
    viewport: { viewport: { scale: 2, originX: 0, originY: 0 } },
  })
  store
    .getState()
    .addImage(placeReferenceImage('a', 'a.png', { width: 200, height: 200 }, [50, 50], 2), {
      kind: 'add-image',
      label: 'open',
    })
  const node = document.createElement('canvas')
  const it = {
    node,
    deps: { store },
    ratio: 1,
    spaceHeld: false,
    swallowedPress: false,
  } as unknown as LiveCanvas
  const removers: (() => void)[] = []
  return { store, node, on: listener(it, removers), removers }
}

/**
 * A press on the image, at screen (100, 100) of the view of scale 2.
 * @returns the event
 */
function pressOnImage(): MouseEvent {
  const event = new MouseEvent('pointerdown')
  Object.defineProperty(event, 'offsetX', { value: 100 })
  Object.defineProperty(event, 'offsetY', { value: 100 })
  return event
}

describe('listener', () => {
  describe('happy path', () => {
    it('hands the tools an event while the map is being edited', () => {
      const { node, on } = setup()
      const heard = vi.fn()
      on('keydown', heard)

      node.dispatchEvent(new KeyboardEvent('keydown', { key: 'p' }))

      expect(heard).toHaveBeenCalledOnce()
    })

    it('keeps the key the images’ mode takes from the tools', () => {
      vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      const { store, node, on } = setup()
      const heard = vi.fn()
      on('keydown', heard)
      store.getState().setImageMode(true)

      node.dispatchEvent(new KeyboardEvent('keydown', { key: 'p' }))
      node.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft' }))

      expect(heard).toHaveBeenCalledOnce()
    })
  })

  describe('variants', () => {
    it('keeps the double-click from the tools in the images’ mode', () => {
      const { store, node, on } = setup()
      const heard = vi.fn()
      on('dblclick', heard)
      store.getState().setImageMode(true)

      node.dispatchEvent(new MouseEvent('dblclick'))

      expect(heard).not.toHaveBeenCalled()
    })

    it('keeps a press on an image, and its release, from the tools', () => {
      const { store, node, on } = setup()
      const down = vi.fn()
      const up = vi.fn()
      on('pointerdown', down)
      on('pointerup', up)
      store.getState().setImageMode(true)

      node.dispatchEvent(pressOnImage())
      node.dispatchEvent(new MouseEvent('pointerup'))

      expect(down).not.toHaveBeenCalled()
      expect(up).not.toHaveBeenCalled()
      expect(store.getState().selectedImageId).toBe('a')
    })

    it('hands the tools a press and its release while the map is being edited', () => {
      const { node, on } = setup()
      const down = vi.fn()
      const up = vi.fn()
      on('pointerdown', down)
      on('pointerup', up)

      node.dispatchEvent(pressOnImage())
      node.dispatchEvent(new MouseEvent('pointerup'))

      expect(down).toHaveBeenCalledOnce()
      expect(up).toHaveBeenCalledOnce()
    })
  })

  describe('edge cases', () => {
    it('removes the very function it added', () => {
      const { node, on, removers } = setup()
      const heard = vi.fn()
      on('keydown', heard)

      for (const remove of removers) remove()
      node.dispatchEvent(new KeyboardEvent('keydown', { key: 'p' }))

      expect(heard).not.toHaveBeenCalled()
    })
  })
})
