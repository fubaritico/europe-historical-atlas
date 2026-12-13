import { describe, expect, it } from 'vitest'

import { paintImages } from './imagePainter'

import type { ImageCanvas, ImageLayer, ImageOnScreen, ImageSurface } from './imagePainter'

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
    clip: () => calls.push(['clip']),
    clearRect: (...args) => calls.push(['clearRect', ...args]),
    save: () => calls.push(['save']),
    restore: () => calls.push(['restore']),
  }
  return { ctx, calls }
}

const source = {} as CanvasImageSource
const FRAME = { stroke: '#5b93d6', width: 2 }

/** A surface that has no layer to give: the images of these tests are flat or opaque. */
const SURFACE: ImageSurface = {
  size: { width: 200, height: 100 },
  layer: () => {
    throw new Error('no layer is expected here')
  },
}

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
    mesh: null,
    handles: null,
    frame: null,
    ...overrides,
  }
}

describe('paintImages', () => {
  describe('happy path', () => {
    it('draws the file whole under its transform, between a save and a restore', () => {
      const { ctx, calls } = recorder()
      paintImages(ctx, [image()], FRAME, SURFACE)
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
      paintImages(ctx, [image({ alpha: 0.25 })], FRAME, SURFACE)
      expect(seen).toBe(0.25)
    })
  })

  describe('variants', () => {
    it('draws the images back to front, each in its own state', () => {
      const { ctx, calls } = recorder()
      paintImages(
        ctx,
        [image({ affine: [1, 0, 0, 1, 0, 0] }), image({ affine: [3, 0, 0, 3, 5, 5] })],
        FRAME,
        SURFACE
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
      paintImages(ctx, [image({ frame: corners }), image()], FRAME, SURFACE)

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
      paintImages(ctx, [image()], FRAME, SURFACE)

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
      paintImages(ctx, [image({ frame: corners })], FRAME, SURFACE)

      const names = calls.map((call) => call[0])
      expect(names.slice(-2)).toEqual(['stroke', 'restore'])
      expect(names.lastIndexOf('save')).toBeGreaterThan(names.lastIndexOf('drawImage'))
      expect(names.lastIndexOf('save')).toBeLessThan(names.indexOf('beginPath'))
    })
  })

  describe('the handles of the selected image (EHA-699)', () => {
    it('squares each corner in the frame’s ink, after the outline', () => {
      const { ctx, calls } = recorder()
      const corners = [
        [10, 10],
        [50, 10],
        [50, 40],
        [10, 40],
      ] as const
      paintImages(ctx, [image({ frame: corners, handles: corners })], FRAME, SURFACE)

      const strokes = calls.filter((call) => call[0] === 'stroke')
      // The outline, then four squares.
      expect(strokes).toHaveLength(5)
      expect(calls.filter((call) => call[0] === 'moveTo').slice(1)).toEqual([
        ['moveTo', 5, 5],
        ['moveTo', 45, 5],
        ['moveTo', 45, 35],
        ['moveTo', 5, 35],
      ])
      // Open squares, in the frame's ink and as thick as its line.
      expect(ctx.lineWidth).toBe(2)
      expect(ctx.strokeStyle).toBe('#5b93d6')
    })

    it('draws no handle for an image that is not selected', () => {
      const { ctx, calls } = recorder()
      paintImages(ctx, [image()], FRAME, SURFACE)

      expect(calls.filter((call) => call[0] === 'stroke')).toEqual([])
    })
  })

  describe('edge cases', () => {
    it('draws nothing for no image', () => {
      const { ctx, calls } = recorder()
      paintImages(ctx, [], FRAME, SURFACE)
      expect(calls).toEqual([])
    })
  })
  describe('a meshed image (EHA-699)', () => {
    // One cell, two triangles: the file's 100×50 laid on a quadrilateral that one affine map cannot make.
    const mesh = {
      columns: 1,
      rows: 1,
      points: [
        [10, 10],
        [90, 10],
        [10, 60],
        [70, 60],
      ],
    } as const

    it('paints an opaque one triangle by triangle on the canvas, each clipped and carried by its own map', () => {
      const { ctx, calls } = recorder()
      paintImages(ctx, [image({ mesh, alpha: 1 })], FRAME, SURFACE)

      const names = calls.map((call) => call[0])
      expect(names.filter((name) => name === 'clip')).toHaveLength(2)
      expect(names.filter((name) => name === 'drawImage')).toHaveLength(2)
      expect(names.filter((name) => name === 'setTransform')).toHaveLength(2)
      expect(names.filter((name) => name === 'save')).toHaveLength(
        names.filter((name) => name === 'restore').length
      )
      // Clipped before it is transformed: the clip is in screen pixels.
      expect(names.indexOf('clip')).toBeLessThan(names.indexOf('setTransform'))
    })

    it('paints a translucent one on a layer at full strength, then lays the layer at the image’s opacity', () => {
      const main = recorder()
      const onLayer = recorder()
      const asked: [number, number][] = []
      const layer: ImageLayer = { ctx: onLayer.ctx, source: {} as CanvasImageSource }
      const surface: ImageSurface = {
        size: { width: 200, height: 100 },
        layer: (width, height) => {
          asked.push([width, height])
          return layer
        },
      }
      paintImages(main.ctx, [image({ mesh, alpha: 0.4 })], FRAME, surface)

      expect(asked).toEqual([[80, 50]])
      expect(onLayer.calls.filter((call) => call[0] === 'drawImage')).toHaveLength(2)
      expect(onLayer.ctx.globalAlpha).toBe(1)
      expect(main.calls.filter((call) => call[0] === 'drawImage')).toEqual([
        ['drawImage', 10, 10, 80, 50],
      ])
      expect(main.ctx.globalAlpha).toBe(0.4)
    })

    it('shifts the triangles on the layer by where its box starts, so the layer is only as large as what is in view', () => {
      const onLayer = recorder()
      const surface: ImageSurface = {
        size: { width: 200, height: 100 },
        layer: () => ({ ctx: onLayer.ctx, source: {} as CanvasImageSource }),
      }
      paintImages(recorder().ctx, [image({ mesh, alpha: 0.5 })], FRAME, surface)

      const firstMove = onLayer.calls.find((call) => call[0] === 'moveTo')
      expect(firstMove?.[1]).toBeLessThan(2)
      expect(firstMove?.[2]).toBeLessThan(2)
    })

    it('paints nothing, and asks for no layer, when a translucent mesh is wholly out of view', () => {
      const main = recorder()
      const surface: ImageSurface = { size: { width: 5, height: 5 }, layer: SURFACE.layer }
      paintImages(main.ctx, [image({ mesh, alpha: 0.5 })], FRAME, surface)

      expect(main.calls).toEqual([])
    })

    it('leaves a flat image on the one affine map, whatever the surface', () => {
      const { ctx, calls } = recorder()
      paintImages(ctx, [image({ mesh: null, alpha: 0.5 })], FRAME, SURFACE)

      expect(calls.map((call) => call[0])).not.toContain('clip')
    })
  })
})
