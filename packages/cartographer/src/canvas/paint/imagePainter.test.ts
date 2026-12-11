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
    strokeStyle: '',
    lineWidth: 0,
    beginPath: () => calls.push(['beginPath']),
    moveTo: (...args) => calls.push(['moveTo', ...args]),
    lineTo: (...args) => calls.push(['lineTo', ...args]),
    closePath: () => calls.push(['closePath']),
    stroke: () => calls.push(['stroke']),
    setTransform: (...args) => calls.push(['setTransform', ...args]),
    drawImage: (...args) => calls.push(['drawImage', ...args.slice(1)]),
    save: () => calls.push(['save']),
    restore: () => calls.push(['restore']),
  }
  return { ctx, calls }
}

const source = {} as CanvasImageSource
const FRAME = { stroke: '#5b93d6', width: 2 }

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
    frame: null,
    ...overrides,
  }
}

describe('paintImages', () => {
  describe('happy path', () => {
    it('draws the file whole under its transform, between a save and a restore', () => {
      const { ctx, calls } = recorder()
      paintImages(ctx, [image()], FRAME)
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
      paintImages(ctx, [image({ alpha: 0.25 })], FRAME)
      expect(seen).toBe(0.25)
    })
  })

  describe('variants', () => {
    it('draws the images back to front, each in its own state', () => {
      const { ctx, calls } = recorder()
      paintImages(
        ctx,
        [image({ affine: [1, 0, 0, 1, 0, 0] }), image({ affine: [3, 0, 0, 3, 5, 5] })],
        FRAME
      )
      const transforms = calls.filter((call) => call[0] === 'setTransform')
      expect(transforms).toEqual([
        ['setTransform', 1, 0, 0, 1, 0, 0],
        ['setTransform', 3, 0, 0, 3, 5, 5],
      ])
      expect(calls.filter((call) => call[0] === 'save')).toHaveLength(2)
      expect(calls.filter((call) => call[0] === 'restore')).toHaveLength(2)
    })
  })

  describe('the selected image', () => {
    it('is outlined by its four corners, in the frame’s ink, after every image is laid', () => {
      const { ctx, calls } = recorder()
      const corners = [
        [1, 2],
        [11, 2],
        [11, 12],
        [1, 12],
      ] as const
      paintImages(ctx, [image({ frame: corners }), image()], FRAME)

      const names = calls.map((call) => call[0])
      expect(names.lastIndexOf('drawImage')).toBeLessThan(names.indexOf('beginPath'))
      expect(calls.filter((call) => call[0] === 'moveTo' || call[0] === 'lineTo')).toEqual([
        ['moveTo', 1, 2],
        ['lineTo', 11, 2],
        ['lineTo', 11, 12],
        ['lineTo', 1, 12],
      ])
      expect(names).toContain('closePath')
      expect(ctx.strokeStyle).toBe('#5b93d6')
      expect(ctx.lineWidth).toBe(2)
    })

    it('draws no frame for an image that is not selected, and touches the ink of nothing', () => {
      const { ctx, calls } = recorder()
      paintImages(ctx, [image()], FRAME)

      expect(calls.map((call) => call[0])).not.toContain('beginPath')
      expect(ctx.strokeStyle).toBe('')
      expect(ctx.lineWidth).toBe(0)
    })

    it('strokes the frame between a save and a restore, so the ink is not left behind', () => {
      const { ctx, calls } = recorder()
      const corners = [
        [1, 2],
        [11, 2],
        [11, 12],
        [1, 12],
      ] as const
      paintImages(ctx, [image({ frame: corners })], FRAME)

      const names = calls.map((call) => call[0])
      expect(names.slice(-2)).toEqual(['stroke', 'restore'])
      expect(names.lastIndexOf('save')).toBeGreaterThan(names.lastIndexOf('drawImage'))
      expect(names.lastIndexOf('save')).toBeLessThan(names.indexOf('beginPath'))
    })
  })

  describe('edge cases', () => {
    it('draws nothing for no image', () => {
      const { ctx, calls } = recorder()
      paintImages(ctx, [], FRAME)
      expect(calls).toEqual([])
    })
  })
})
