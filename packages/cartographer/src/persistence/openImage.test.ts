import { afterEach, describe, expect, it, vi } from 'vitest'

import { cloneYearDocument } from '@europe-historical-atlas/core/data/yearDocument'

import { openEmptyYear } from '../state/openEmptyYear'
import { createCartographerStore } from '../state/store'
import { UNFRAMED } from '../viewport/viewport'

import { browserImageIo, openImage, openImageGesture } from './openImage'
import { persistenceWords } from './persistenceWords'

import type { OpenImageDeps } from './openImage'

afterEach(() => {
  vi.restoreAllMocks()
})

/**
 * Everything an opening needs, with a framed view at scale 2 and a canvas whose middle is (500, 300).
 * @param overrides - what the test changes
 * @returns the deps and the spies
 */
function setup(overrides: Partial<OpenImageDeps> = {}) {
  const store = createCartographerStore({
    edition: { document: openEmptyYear(1100), clone: cloneYearDocument },
    viewport: { viewport: { scale: 2, originX: 0, originY: 0 } },
  })
  const held = new Map<string, CanvasImageSource>()
  const desk: OpenImageDeps['desk'] = {
    set: (id, source) => {
      held.set(id, source)
    },
    centre: () => [500, 300],
  }
  const report = vi.fn()
  const bitmap = { width: 400, height: 200, close: vi.fn() } as unknown as ImageBitmap
  const deps: OpenImageDeps = {
    store,
    desk,
    pick: () => Promise.resolve(new File(['x'], 'plate.png')),
    decode: () => Promise.resolve(bitmap),
    newId: () => 'img-1',
    report,
    words: () => persistenceWords('fr'),
    ...overrides,
  }
  return { deps, store, held, report, bitmap }
}

describe('openImage', () => {
  describe('happy path', () => {
    it('lays the image at the file’s size as seen, centred on the middle of the screen', async () => {
      const { deps, store } = setup()
      await openImage(deps)
      const [image] = store.getState().images
      expect(image?.id).toBe('img-1')
      expect(image?.name).toBe('plate.png')
      // 400×200 file pixels at scale 2 are 200×100 backdrop pixels, around (500, 300).
      expect(image?.corners).toEqual([
        [400, 250],
        [600, 250],
        [600, 350],
        [400, 350],
      ])
    })

    it('keeps the decoded pixels on the desk under the same id', async () => {
      const { deps, held, bitmap } = setup()
      await openImage(deps)
      expect(held.get('img-1')).toBe(bitmap)
    })
  })

  describe('variants', () => {
    it('does nothing when the chooser is cancelled — no image, no message', async () => {
      const { deps, store, report } = setup({ pick: () => Promise.resolve(null) })
      await openImage(deps)
      expect(store.getState().images).toEqual([])
      expect(report).not.toHaveBeenCalled()
    })

    it('stacks a second image over the first', async () => {
      const { deps, store } = setup()
      await openImage(deps)
      await openImage({ ...deps, newId: () => 'img-2' })
      expect(store.getState().images.map((image) => image.id)).toEqual(['img-1', 'img-2'])
    })
  })

  describe('managed errors', () => {
    it('says so in the error dialogue and the console when the file is no image, and lays nothing', async () => {
      const error = vi.spyOn(console, 'error').mockImplementation(() => undefined)
      const { deps, store, held, report } = setup({
        decode: () => Promise.reject(new Error('not an image')),
      })
      await openImage(deps)
      expect(store.getState().images).toEqual([])
      expect(held.has('img-1')).toBe(false)
      expect(error).toHaveBeenCalledOnce()
      expect(report).toHaveBeenCalledWith({
        tone: 'alarm',
        topic: 'image',
        text: '« plate.png » n’a pas pu être ouverte comme image (détail dans la console)',
      })
    })

    it('refuses an empty image, frees its pixels and says so', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => undefined)
      const close = vi.fn()
      const empty = { width: 0, height: 0, close } as unknown as ImageBitmap
      const { deps, store, report } = setup({ decode: () => Promise.resolve(empty) })
      await openImage(deps)
      expect(store.getState().images).toEqual([])
      expect(close).toHaveBeenCalledOnce()
      expect(report).toHaveBeenCalledOnce()
    })

    it('keeps the pixels of the image already held when the store refuses the id, and frees the new ones', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => undefined)
      const { deps, held, bitmap, store } = setup()
      await openImage(deps)
      const close = vi.fn()
      const second = { width: 10, height: 10, close } as unknown as ImageBitmap
      await openImage({ ...deps, decode: () => Promise.resolve(second) })

      expect(store.getState().images).toHaveLength(1)
      expect(held.get('img-1')).toBe(bitmap)
      expect(close).toHaveBeenCalledOnce()
    })

    it('declines before asking for a file when no canvas is on screen', async () => {
      vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      const pick = vi.fn()
      const { deps, report } = setup({ pick, desk: { set: () => undefined, centre: () => null } })
      await openImage(deps)
      expect(pick).not.toHaveBeenCalled()
      expect(report).toHaveBeenCalledWith(
        expect.objectContaining({ tone: 'alarm', topic: 'image' })
      )
    })

    it('declines when the view is not framed yet', async () => {
      vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      const unframed = createCartographerStore({
        edition: { document: openEmptyYear(1100), clone: cloneYearDocument },
        viewport: { viewport: UNFRAMED },
      })
      const { deps, report } = setup({ store: unframed })
      await openImage(deps)
      expect(unframed.getState().images).toEqual([])
      expect(report).toHaveBeenCalledOnce()
    })
  })
})

describe('openImageGesture', () => {
  it('returns at once, and asks the page’s chooser — a cancelled one lays nothing', async () => {
    const { deps, store } = setup()
    const input = document.createElement('input')
    const click = vi.spyOn(input, 'click').mockImplementation(() => undefined)
    const command = openImageGesture({
      store: deps.store,
      desk: deps.desk,
      page: { createElement: () => input },
      report: deps.report,
      words: deps.words,
    })

    command()
    input.dispatchEvent(new Event('cancel'))
    await Promise.resolve()

    expect(click).toHaveBeenCalledOnce()
    expect(store.getState().images).toEqual([])
  })
})

describe('openImageGesture, one opening at a time', () => {
  it('declines a second call while the first is still choosing a file, and takes the next one after', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const { deps } = setup()
    const input = document.createElement('input')
    const click = vi.spyOn(input, 'click').mockImplementation(() => undefined)
    const command = openImageGesture({
      store: deps.store,
      desk: deps.desk,
      page: { createElement: () => input },
      report: deps.report,
      words: deps.words,
    })

    command()
    command()
    expect(warn).toHaveBeenCalledOnce()
    expect(click).toHaveBeenCalledOnce()

    input.dispatchEvent(new Event('cancel'))
    await new Promise((resolve) => setTimeout(resolve, 0))
    command()

    expect(warn).toHaveBeenCalledOnce()
    expect(click).toHaveBeenCalledTimes(2)
  })
})

describe('browserImageIo', () => {
  it('names each image with a fresh id', () => {
    const io = browserImageIo({ createElement: () => document.createElement('input') })

    expect(io.newId()).not.toBe(io.newId())
  })
})
