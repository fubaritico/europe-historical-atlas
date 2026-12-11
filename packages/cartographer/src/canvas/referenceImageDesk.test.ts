import { describe, expect, it, vi } from 'vitest'

import { createReferenceImageDesk } from './referenceImageDesk'

/**
 * A stand-in for a decoded file that records being freed.
 * @returns the source and its `close` spy
 */
function bitmap() {
  const close = vi.fn()
  return { source: { close } as unknown as CanvasImageSource, close }
}

/**
 * A canvas that records its size and its context's calls.
 * @returns the canvas and what it saw
 */
function fakeCanvas() {
  const calls: string[] = []
  const ctx = {
    setTransform: () => calls.push('setTransform'),
    clearRect: () => calls.push('clearRect'),
  }
  const canvas = { width: 0, height: 0, getContext: () => ctx }
  return { canvas: canvas as unknown as HTMLCanvasElement, calls, ctx }
}

describe('reference image desk', () => {
  describe('happy path', () => {
    it('answers the pixels it was given, by id', () => {
      const desk = createReferenceImageDesk()
      const { source } = bitmap()
      desk.set('a', source)
      expect(desk.get('a')).toBe(source)
    })

    it('tells the middle of the screen as the canvas registered it', () => {
      const desk = createReferenceImageDesk()
      desk.registerCentre(() => [12, 34])
      expect(desk.centre()).toEqual([12, 34])
    })
  })

  describe('variants', () => {
    it('frees a bitmap’s pixels when its id is deleted', () => {
      const desk = createReferenceImageDesk()
      const { source, close } = bitmap()
      desk.set('a', source)
      desk.delete('a')
      expect(close).toHaveBeenCalledOnce()
      expect(desk.get('a')).toBeNull()
    })

    it('frees the pixels it replaces, and keeps the new ones', () => {
      const desk = createReferenceImageDesk()
      const old = bitmap()
      const next = bitmap()
      desk.set('a', old.source)
      desk.set('a', next.source)
      expect(old.close).toHaveBeenCalledOnce()
      expect(next.close).not.toHaveBeenCalled()
      expect(desk.get('a')).toBe(next.source)
    })

    it('does not free what it is handed again', () => {
      const desk = createReferenceImageDesk()
      const { source, close } = bitmap()
      desk.set('a', source)
      desk.set('a', source)
      expect(close).not.toHaveBeenCalled()
    })

    it('asks the last canvas that registered', () => {
      const desk = createReferenceImageDesk()
      desk.registerCentre(() => [1, 1])
      desk.registerCentre(() => [2, 2])
      expect(desk.centre()).toEqual([2, 2])
    })

    it('lets go of a plain image element without calling close on it', () => {
      const desk = createReferenceImageDesk()
      desk.set('a', document.createElement('canvas'))
      expect(() => {
        desk.delete('a')
      }).not.toThrow()
    })
  })

  describe('the file an image comes from', () => {
    it('keeps the file beside the pixels, for the map to keep it', () => {
      const desk = createReferenceImageDesk()
      const file = new File(['x'], 'plate.png')
      desk.set('a', document.createElement('canvas'), file)

      expect(desk.fileOf('a')).toBe(file)
    })

    it('answers null for an image set with no file', () => {
      const desk = createReferenceImageDesk()
      desk.set('a', document.createElement('canvas'))

      expect(desk.fileOf('a')).toBeNull()
    })

    it('lets go of the file with the pixels', () => {
      const desk = createReferenceImageDesk()
      desk.set('a', document.createElement('canvas'), new File(['x'], 'p.png'))
      desk.delete('a')

      expect(desk.fileOf('a')).toBeNull()
    })
  })

  describe('managed errors', () => {
    it('answers null for an id nobody holds', () => {
      expect(createReferenceImageDesk().get('zz')).toBeNull()
    })

    it('answers no middle while no canvas is registered', () => {
      expect(createReferenceImageDesk().centre()).toBeNull()
    })

    it('ignores the deletion of an id nobody holds', () => {
      expect(() => {
        createReferenceImageDesk().delete('zz')
      }).not.toThrow()
    })
  })

  describe('edge cases', () => {
    it('answers no middle once the canvas has unregistered', () => {
      const desk = createReferenceImageDesk()
      const unregister = desk.registerCentre(() => [1, 1])
      unregister()
      expect(desk.centre()).toBeNull()
    })

    it('keeps a newer canvas when an older one unregisters late', () => {
      const desk = createReferenceImageDesk()
      const stale = desk.registerCentre(() => [1, 1])
      desk.registerCentre(() => [2, 2])
      stale()
      expect(desk.centre()).toEqual([2, 2])
    })
  })

  describe('the layer for a translucent mesh (EHA-699)', () => {
    it('gives a surface of the size asked, emptied, over the canvas it made', () => {
      const made = fakeCanvas()
      const desk = createReferenceImageDesk(() => made.canvas)
      const layer = desk.layer(80, 50)

      expect([made.canvas.width, made.canvas.height]).toEqual([80, 50])
      expect(layer.source).toBe(made.canvas)
      expect(layer.ctx).toBe(made.ctx)
      expect(made.calls).toEqual(['setTransform', 'clearRect'])
    })

    it('makes its canvas once, and resizes it only when the size changes', () => {
      const made = fakeCanvas()
      let makes = 0
      const desk = createReferenceImageDesk(() => {
        makes += 1
        return made.canvas
      })
      desk.layer(80, 50)
      let writes = 0
      Object.defineProperty(made.canvas, 'width', {
        get: () => 80,
        set: () => {
          writes += 1
        },
      })
      desk.layer(80, 50)
      desk.layer(90, 50)

      expect(makes).toBe(1)
      expect(writes).toBe(1)
    })

    it('says so when the page cannot make a 2D canvas', () => {
      const desk = createReferenceImageDesk(
        () => ({ width: 0, height: 0, getContext: () => null }) as unknown as HTMLCanvasElement
      )

      expect(() => desk.layer(10, 10)).toThrow(/2D canvas/)
    })
  })
})
