import { afterEach, describe, expect, it, vi } from 'vitest'

import { cloneYearDocument } from '@europe-historical-atlas/core/data/yearDocument'
import { placeReferenceImage } from '@europe-historical-atlas/core/editor/referenceImage'

import { openEmptyYear } from '../state/openEmptyYear'
import { createCartographerStore } from '../state/store'

import { bakeImage } from './bakeImage'
import { persistenceWords } from './persistenceWords'

import type { BakeImageDeps } from './bakeImage'

afterEach(() => {
  vi.restoreAllMocks()
})

const OPEN = { kind: 'add-image', label: 'open' }
const CONE = { style: 'cone', curvature: 40, centre: 0 } as const

/**
 * A store holding one bent image, and the collaborators of a bake, as literals.
 * @param overrides - what the test changes
 * @returns the deps and the spies
 */
function setup(overrides: Partial<BakeImageDeps> = {}) {
  const store = createCartographerStore({
    edition: { document: openEmptyYear(476), clone: cloneYearDocument },
    viewport: { viewport: { scale: 1, originX: 0, originY: 0 } },
  })
  const plate = placeReferenceImage('old', 'plate.png', { width: 400, height: 200 }, [500, 300], 1)
  store.getState().addImage({ ...plate, warp: CONE }, OPEN)
  const held = new Map<string, CanvasImageSource>()
  const bitmap = { width: 10, height: 10, close: vi.fn() } as unknown as ImageBitmap
  const report = vi.fn()
  const deps: BakeImageDeps = {
    store,
    desk: {
      get: (id) => (id === 'old' ? bitmap : null),
      set: (id, source) => held.set(id, source),
    },
    render: () => Promise.resolve(new Blob(['png'])),
    decode: () => Promise.resolve(bitmap),
    newId: () => 'baked',
    report,
    words: () => persistenceWords('en'),
    ...overrides,
  }
  return { deps, store, held, report, bitmap }
}

describe('bakeImage', () => {
  describe('happy path', () => {
    it('lays a flat image after the bent one, which is kept hidden', async () => {
      const { deps, store, held, bitmap } = setup()
      await bakeImage(deps, 'old')
      const [original, image] = store.getState().images
      expect(original?.hidden).toBe(true)
      expect(image?.id).toBe('baked')
      expect(image?.mergedFrom).toBe('old')
      expect(image?.name).toBe('plate.png (merged)')
      expect(image?.warp).toBeUndefined()
      expect(held.get('baked')).toBe(bitmap)
    })

    it('selects the baked image, so the panel is on it to bend it again', async () => {
      const { deps, store } = setup()
      store.getState().setImageMode(true)
      store.getState().selectImage('old')
      await bakeImage(deps, 'old')
      expect(store.getState().selectedImageId).toBe('baked')
    })

    it('is one step of the history, and an undo brings the bent image back with its settings', async () => {
      const { deps, store } = setup()
      const steps = store.getState().rows.length
      await bakeImage(deps, 'old')
      expect(store.getState().rows).toHaveLength(steps + 1)
      expect(store.getState().undoLabel).toBe('merge the transformation of plate.png')
      store.getState().undo()
      expect(store.getState().images).toHaveLength(1)
      expect(store.getState().images[0]?.id).toBe('old')
      expect(store.getState().images[0]?.hidden).toBeUndefined()
      expect(store.getState().images[0]?.warp).toEqual(CONE)
      store.getState().redo()
      expect(store.getState().images[1]?.id).toBe('baked')
    })
  })

  describe('managed errors', () => {
    it('refuses an image with no envelope, says so, and changes nothing', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => undefined)
      const { deps, store, report } = setup()
      store.getState().previewImageWarp('old', null)
      const before = store.getState().images
      await bakeImage(deps, 'old')
      expect(store.getState().images).toEqual(before)
      expect(report).toHaveBeenCalledOnce()
    })

    it('refuses an image nobody holds, and a render that fails, each said', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => undefined)
      const missing = setup()
      await bakeImage(missing.deps, 'nope')
      expect(missing.report).toHaveBeenCalledOnce()
      const failing = setup({ render: () => Promise.reject(new Error('no canvas')) })
      await bakeImage(failing.deps, 'old')
      expect(failing.store.getState().images[0]?.id).toBe('old')
      expect(failing.report).toHaveBeenCalledOnce()
    })

    it('keeps a locked image locked once merged (CARTO-708)', async () => {
      const { deps, store } = setup()
      store.getState().setImageLocked('old', true, { kind: 'lock-image', label: 'lock' })
      await bakeImage(deps, 'old')
      expect(store.getState().images[1]?.locked).toBe(true)
    })

    it('declines an original already set aside by a merge, with a warning and no second copy', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      const { deps, store, report } = setup()
      store.getState().setImageMode(true)
      await bakeImage(deps, 'old')
      const after = store.getState().images
      await bakeImage({ ...deps, newId: () => 'again' }, 'old')
      expect(store.getState().images).toBe(after)
      expect(warn).toHaveBeenCalledOnce()
      expect(report).not.toHaveBeenCalled()
    })

    it('refuses, said, a merge whose image changed while its picture was painted, and lays nothing', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => undefined)
      const close = vi.fn()
      const bitmap = { width: 10, height: 10, close } as unknown as ImageBitmap
      const { deps, store, report } = setup({ decode: () => Promise.resolve(bitmap) })
      const render = () => {
        store.getState().previewImageOpacity('old', 40)
        return Promise.resolve(new Blob(['png']))
      }
      await bakeImage({ ...deps, render }, 'old')
      expect(store.getState().images).toHaveLength(1)
      expect(store.getState().images[0]?.hidden).toBeUndefined()
      expect(report).toHaveBeenCalledOnce()
      expect(close).toHaveBeenCalled()
    })
  })
})
