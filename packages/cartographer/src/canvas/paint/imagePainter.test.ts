import { describe, expect, it } from 'vitest'

import { paintImages } from './imagePainter'

import type { ImageCanvas, ImageOnScreen } from './imagePainter'

/** What a recording context saw, in order. */
type Call = [string, ...unknown[]]

/**
 * A context that records what it is asked.
 * @returns the context and its calls
 */
function recorder() {
  const calls: Call[] = []
  const ctx: ImageCanvas = {
    globalAlpha: 1,
    setTransform: (...args) => calls.push(['setTransform', ...args]),
    drawImage: (...args) => calls.push(['drawImage', ...args.slice(1)]),
    save: () => calls.push(['save']),
    restore: () => calls.push(['restore']),
  }
  return { ctx, calls }
}

const source = {} as CanvasImageSource

/**
 * An image on screen.
 * @param overrides - what the test cares about
 * @returns the image
 */
function image(overrides: Partial<ImageOnScreen> = {}): ImageOnScreen {
  return {
    image: source,
    natural: { width: 100, height: 50 },
    affine: [2, 0, 0, 2, 10, 20],
    alpha: 0.5,
    ...overrides,
  }
}

describe('paintImages', () => {
  describe('happy path', () => {
    it('draws the file whole under its transform, between a save and a restore', () => {
      const { ctx, calls } = recorder()
      paintImages(ctx, [image()])
      expect(calls).toEqual([
        ['save'],
        ['setTransform', 2, 0, 0, 2, 10, 20],
        ['drawImage', 0, 0, 100, 50],
        ['restore'],
      ])
    })

    it('draws the image at its opacity', () => {
      const { ctx } = recorder()
      let seen = -1
      ctx.drawImage = () => {
        seen = ctx.globalAlpha
      }
      paintImages(ctx, [image({ alpha: 0.25 })])
      expect(seen).toBe(0.25)
    })
  })

  describe('variants', () => {
    it('draws the images back to front, each in its own state', () => {
      const { ctx, calls } = recorder()
      paintImages(ctx, [
        image({ affine: [1, 0, 0, 1, 0, 0] }),
        image({ affine: [3, 0, 0, 3, 5, 5] }),
      ])
      const transforms = calls.filter((call) => call[0] === 'setTransform')
      expect(transforms).toEqual([
        ['setTransform', 1, 0, 0, 1, 0, 0],
        ['setTransform', 3, 0, 0, 3, 5, 5],
      ])
      expect(calls.filter((call) => call[0] === 'save')).toHaveLength(2)
      expect(calls.filter((call) => call[0] === 'restore')).toHaveLength(2)
    })
  })

  describe('edge cases', () => {
    it('draws nothing for no image', () => {
      const { ctx, calls } = recorder()
      paintImages(ctx, [])
      expect(calls).toEqual([])
    })
  })
})
