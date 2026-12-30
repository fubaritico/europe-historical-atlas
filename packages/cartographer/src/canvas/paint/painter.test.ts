import { describe, expect, it } from 'vitest'

import { DEFAULT_LAYERS } from '../../state/layersSlice'

import { paintCanvas } from './painter'

import type { BorderKind, CanvasScene, PaintStyle, Painter2D } from './painter'
import type { PixelSize, Point } from '../../viewport/viewport'
import type { BorderHand } from '@europe-historical-atlas/core/data/borderHands'

/** One call the fake recorded: what was asked for, and the state the context was in. */
interface Call {
  /** The member called. */
  op: string
  /** Its arguments — the backdrop passes an image source among them. */
  args: (number | string | CanvasImageSource | undefined)[]
  /** The fill colour at the time. */
  fillStyle: string | CanvasGradient | CanvasPattern
  /** The stroke colour at the time. */
  strokeStyle: string | CanvasGradient | CanvasPattern
  /** The blend at the time. */
  globalCompositeOperation: string
  /** The opacity at the time — a layer's, in `{Layers}`. */
  globalAlpha: number
  /** The stroke width at the time. */
  lineWidth: number
  /** The dash at the time — empty for a continuous line. */
  lineDash: number[]
}

/**
 * A context that records instead of drawing.
 *
 * jsdom has no 2D context, so this is what makes the painter testable at all — and it is why the painter
 * declares the members it needs structurally rather than taking `CanvasRenderingContext2D`.
 * @returns the fake and the calls it collects
 */
function recordingContext(): { ctx: Painter2D; calls: Call[] } {
  const calls: Call[] = []
  const state: {
    fillStyle: string | CanvasGradient | CanvasPattern
    strokeStyle: string | CanvasGradient | CanvasPattern
    lineWidth: number
    globalCompositeOperation: GlobalCompositeOperation
    globalAlpha: number
    lineDash: number[]
  } = {
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 0,
    globalCompositeOperation: 'source-over',
    globalAlpha: 1,
    lineDash: [],
  }
  const record =
    (op: string) =>
    (...args: (number | string | CanvasImageSource | undefined)[]): void => {
      calls.push({
        op,
        args,
        fillStyle: state.fillStyle,
        strokeStyle: state.strokeStyle,
        lineWidth: state.lineWidth,
        globalCompositeOperation: state.globalCompositeOperation,
        globalAlpha: state.globalAlpha,
        lineDash: state.lineDash,
      })
    }
  const ctx: Painter2D = {
    clearRect: record('clearRect'),
    fillRect: record('fillRect'),
    strokeRect: record('strokeRect'),
    beginPath: record('beginPath'),
    moveTo: record('moveTo'),
    lineTo: record('lineTo'),
    closePath: record('closePath'),
    arc: record('arc'),
    stroke: record('stroke'),
    fill: record('fill'),
    drawImage: record('drawImage'),
    setTransform: record('setTransform'),
    setLineDash: (segments: number[]) => {
      record('setLineDash')(...segments)
      state.lineDash = [...segments]
    },
    lineCap: 'butt',
    font: '',
    textBaseline: 'alphabetic',
    fillText: record('fillText'),
    strokeText: record('strokeText'),
    clip: record('clip'),
    save: record('save'),
    restore: record('restore'),
    get fillStyle(): string | CanvasGradient | CanvasPattern {
      return state.fillStyle
    },
    set fillStyle(value: string | CanvasGradient | CanvasPattern) {
      state.fillStyle = value
    },
    get strokeStyle(): string | CanvasGradient | CanvasPattern {
      return state.strokeStyle
    },
    set strokeStyle(value: string | CanvasGradient | CanvasPattern) {
      state.strokeStyle = value
    },
    get lineWidth(): number {
      return state.lineWidth
    },
    set lineWidth(value: number) {
      state.lineWidth = value
    },
    get globalCompositeOperation() {
      return state.globalCompositeOperation
    },
    set globalCompositeOperation(value: GlobalCompositeOperation) {
      state.globalCompositeOperation = value
    },
    get globalAlpha(): number {
      return state.globalAlpha
    },
    set globalAlpha(value: number) {
      state.globalAlpha = value
    },
  }
  return { ctx, calls }
}

/** The design's values, from `design/chrome.css`. */
const STYLE: PaintStyle = {
  background: '#d9ccad',
  pathStroke: '#5b93d6',
  pathWidth: 1,
  anchorFill: '#ffffff',
  anchorStroke: '#5b93d6',
  anchorRadius: 4,
  replacedStroke: '#c86a52',
  snapAnchorRadius: 2,
  // Widths and inks of the test's own, so a test reads the style it is handed, never the design's numbers.
  borders: {
    state: {
      coreColor: '#f3e7cd',
      coreWidth: 1.4,
      edgeColor: '#5c3a2e',
      edgeWidth: 3.2,
      opacity: 0.25,
    },
    vassal: { color: '#000000', width: 0.8, opacity: 0.05 },
    frontier: { color: '#6b4a30', width: 2.4, opacity: 0.75 },
  },
  fillBlend: 'overlay',
  coastStroke: 'rgba(60, 50, 38, 0.85)',
  coastWidth: 1,
  riverStroke: 'rgba(74, 52, 36, 0.3)',
  riverWidthMajor: 1.25,
  riverWidthMinor: 0.95,
  cityInk: '#5c3a2e',
  cityHalo: '#f3e7cd',
  cityMissing: '#c86a52',
  cityToCorrect: '#d9b44a',
  cityRadius: 3,
  cityPointRadius: 3,
  cityFontSize: 11,
  hatchWidth: 6,
}

const SIZE: PixelSize = { width: 800, height: 600 }

/** Two anchors of a square, enough for a ring and for handles. */
const SQUARE: Point[] = [
  [100, 100],
  [200, 100],
  [200, 200],
  [100, 200],
]

/**
 * A scene with whatever a test needs.
 * @param overrides - the parts this test cares about
 * @returns a complete scene
 */
function scene(overrides: Partial<CanvasScene> = {}): CanvasScene {
  return {
    backdrop: null,
    images: [],
    imageMode: false,
    rings: [],
    openRings: [],
    fills: [],
    tribeFeathers: [],
    anchors: [],
    // Every anchor gets a handle unless a test says otherwise — the handle filter is the scene's
    // decision (`targetHandles`), not the painter's, which only draws the indices it is handed.
    handles: (overrides.anchors ?? []).map((_, index) => index),
    snapAnchors: [],
    extentOutline: [],
    borders: [],
    layers: DEFAULT_LAYERS,
    selected: new Set<number>(),
    cities: [],
    citiesAsPoints: false,
    hatches: [],
    hatchOrigin: [0, 0],
    vectors: null,
    ...overrides,
  }
}

/** The ops a painted scene performed, in order. */
function ops(calls: Call[]): string[] {
  return calls.map((call) => call.op)
}

/** A scene carrying one coast contour and one river, under a doubled view. */
const withVectors = (scale = 2) =>
  scene({
    vectors: {
      coast: [
        {
          points: [
            [0, 0],
            [10, 0],
            [10, 10],
          ],
          closed: true,
          bounds: { left: 0, top: 0, right: 10, bottom: 10 },
        },
      ],
      rivers: [
        {
          points: [
            [1, 1],
            [5, 5],
          ],
          bounds: { left: 1, top: 1, right: 5, bottom: 5 },
          rank: 1,
        },
      ],
      scale,
      originX: 7,
      originY: 9,
    },
  })

describe('painter', () => {
  describe('happy path', () => {
    it('clears, then lays the background over the whole canvas', () => {
      const { ctx, calls } = recordingContext()

      paintCanvas(ctx, SIZE, scene(), STYLE)

      expect(calls[0]?.op).toBe('clearRect')
      expect(calls[0]?.args).toEqual([0, 0, 800, 600])
      expect(calls[1]?.op).toBe('fillRect')
      expect(calls[1]?.fillStyle).toBe('#d9ccad')
    })

    it('strokes a ring as a closed path, in the edit ink', () => {
      const { ctx, calls } = recordingContext()

      paintCanvas(ctx, SIZE, scene({ rings: [SQUARE] }), STYLE)

      // From the first `moveTo` on, the `beginPath` before it included: this test is about the ring, and
      // nothing else drawn should decide whether it passes.
      const start = calls.findIndex((call) => call.op === 'moveTo')
      const path = calls
        .slice(start - 1)
        .filter((call) =>
          ['beginPath', 'moveTo', 'lineTo', 'closePath', 'stroke'].includes(call.op)
        )

      expect(ops(path)).toEqual([
        'beginPath',
        'moveTo',
        'lineTo',
        'lineTo',
        'lineTo',
        'closePath',
        'stroke',
      ])
      expect(path[1]?.args).toEqual([100, 100])
      expect(path[1]?.strokeStyle).toBe('#5b93d6')
      expect(path[1]?.lineWidth).toBe(1)
    })

    // open-outlines.md: an open outline is stroked as Illustrator strokes an open path — no line between its ends.
    it('strokes an open outline without the line between its two ends', () => {
      const { ctx, calls } = recordingContext()

      paintCanvas(ctx, SIZE, scene({ openRings: [SQUARE] }), STYLE)

      const start = calls.findIndex((call) => call.op === 'moveTo')
      const path = calls
        .slice(start - 1)
        .filter((call) =>
          ['beginPath', 'moveTo', 'lineTo', 'closePath', 'stroke'].includes(call.op)
        )

      expect(ops(path)).toEqual(['beginPath', 'moveTo', 'lineTo', 'lineTo', 'lineTo', 'stroke'])
    })

    it('draws a handle per anchor, white inside a blue outline', () => {
      const { ctx, calls } = recordingContext()

      paintCanvas(ctx, SIZE, scene({ anchors: SQUARE }), STYLE)

      const arcs = calls.filter((call) => call.op === 'arc')

      expect(arcs).toHaveLength(4)
      expect(arcs[0]?.args).toEqual([100, 100, 4, 0, Math.PI * 2])
      expect(arcs[0]?.fillStyle).toBe('#ffffff')
      expect(arcs[0]?.strokeStyle).toBe('#5b93d6')
    })
  })

  describe('variants', () => {
    it('lays the terrain over the vellum', () => {
      const { ctx, calls } = recordingContext()
      const image = {} as CanvasImageSource

      paintCanvas(
        ctx,
        SIZE,
        scene({
          backdrop: { image, sea: null, rect: { x: -40, y: -10, width: 1600, height: 1400 } },
        }),
        STYLE
      )
      const order = ops(calls)
      const drawn = calls.find((call) => call.op === 'drawImage')

      expect(drawn?.args).toEqual([image, -40, -10, 1600, 1400])
      expect(order.indexOf('fillRect')).toBeLessThan(order.indexOf('drawImage'))
    })

    // CARTO-697: the plates the author traces over sit over everything, the sea and the outlines included.
    it('lays a reference image over everything else, and the fills in their own blend', () => {
      const { ctx, calls } = recordingContext()
      const relief = {} as CanvasImageSource
      const sea = {} as CanvasImageSource
      const plate = {} as CanvasImageSource
      const triangle = [
        [0, 0],
        [5, 0],
        [5, 5],
      ] as const

      paintCanvas(
        ctx,
        SIZE,
        scene({
          backdrop: { image: relief, sea, rect: { x: 0, y: 0, width: 10, height: 10 } },
          images: [
            {
              image: plate,
              natural: { width: 4, height: 2 },
              affine: [1, 0, 0, 1, 0, 0],
              alpha: 1,
              mesh: null,
              handles: null,
              frame: null,
            },
          ],
          fills: [{ rings: [triangle], colour: '#ff0000' }],
          rings: [triangle],
          anchors: [[1, 1]],
        }),
        STYLE
      )
      const order = ops(calls)
      const fill = calls.find((call) => call.op === 'fill' && call.fillStyle === '#ff0000')

      expect(calls.filter((call) => call.op === 'drawImage').map((call) => call.args[0])).toEqual([
        relief,
        sea,
        plate,
      ])
      expect(order.indexOf('setTransform')).toBeGreaterThan(order.lastIndexOf('stroke'))
      expect(order.indexOf('setTransform')).toBeGreaterThan(order.lastIndexOf('arc'))
      expect(fill?.globalCompositeOperation).toBe(STYLE.fillBlend)
    })

    // CARTO-697: while the images are edited the drawing is left unpainted, and the plates are worked on bare.
    it('leaves the drawing unpainted while the images are edited, and paints the relief, the coast and the images', () => {
      const { ctx, calls } = recordingContext()
      const relief = {} as CanvasImageSource
      const plate = {} as CanvasImageSource
      const triangle = [
        [0, 0],
        [5, 0],
        [5, 5],
      ] as const

      paintCanvas(
        ctx,
        SIZE,
        scene({
          imageMode: true,
          backdrop: { image: relief, sea: null, rect: { x: 0, y: 0, width: 10, height: 10 } },
          images: [
            {
              image: plate,
              natural: { width: 4, height: 2 },
              affine: [1, 0, 0, 1, 0, 0],
              alpha: 1,
              mesh: null,
              handles: null,
              frame: null,
            },
          ],
          fills: [{ rings: [triangle], colour: '#ff0000' }],
          rings: [triangle],
          anchors: [[1, 1]],
          handles: [0],
          vectors: withVectors().vectors,
        }),
        STYLE
      )
      const names = ops(calls)

      expect(calls.filter((call) => call.op === 'drawImage').map((call) => call.args[0])).toEqual([
        relief,
        plate,
      ])
      expect(calls.some((call) => call.fillStyle === '#ff0000' && call.op === 'fill')).toBe(false)
      expect(names).not.toContain('arc')
      expect(names).toContain('stroke')
    })

    it('gives the sea back over the fills and the borders, so a colour stops on the coast', () => {
      const { ctx, calls } = recordingContext()
      const image = {} as CanvasImageSource
      const sea = {} as CanvasImageSource
      const rect = { x: -40, y: -10, width: 1600, height: 1400 }

      paintCanvas(
        ctx,
        SIZE,
        scene({
          backdrop: { image, sea, rect },
          fills: [
            {
              rings: [
                [
                  [0, 0],
                  [100, 0],
                  [0, 100],
                ],
              ],
              colour: '#aa0000',
            },
          ],
        }),
        STYLE
      )
      const order = ops(calls)
      const images = calls.filter((call) => call.op === 'drawImage')

      expect(images.map((call) => call.args)).toEqual([
        [image, -40, -10, 1600, 1400],
        [sea, -40, -10, 1600, 1400],
      ])
      expect(order.indexOf('fill')).toBeLessThan(order.lastIndexOf('drawImage'))
    })

    it('gives no sea back while the relief layer is hidden', () => {
      const { ctx, calls } = recordingContext()
      const sea = {} as CanvasImageSource
      const base = scene()

      paintCanvas(
        ctx,
        SIZE,
        scene({
          backdrop: {
            image: {} as CanvasImageSource,
            sea,
            rect: { x: 0, y: 0, width: 10, height: 10 },
          },
          layers: { ...base.layers, backdrop: { ...base.layers.backdrop, visible: false } },
        }),
        STYLE
      )

      expect(calls.filter((call) => call.op === 'drawImage')).toHaveLength(0)
    })

    it('draws no terrain while there is none, rather than a flat colour that reads as land', () => {
      const { ctx, calls } = recordingContext()

      paintCanvas(ctx, SIZE, scene({ backdrop: null }), STYLE)

      expect(ops(calls)).not.toContain('drawImage')
      expect(ops(calls)).toContain('fillRect')
    })

    it('fills a selected handle solid, in the same reserved blue', () => {
      const { ctx, calls } = recordingContext()

      paintCanvas(ctx, SIZE, scene({ anchors: SQUARE, selected: new Set([2]) }), STYLE)

      const arcs = calls.filter((call) => call.op === 'arc')

      expect(arcs[1]?.fillStyle).toBe('#ffffff')
      expect(arcs[2]?.fillStyle).toBe('#5b93d6')
      expect(arcs[3]?.fillStyle).toBe('#ffffff')
    })

    it('strokes every ring it is given', () => {
      const { ctx, calls } = recordingContext()

      paintCanvas(ctx, SIZE, scene({ rings: [SQUARE, SQUARE, SQUARE] }), STYLE)

      expect(calls.filter((call) => call.op === 'closePath')).toHaveLength(3)
    })

    it('takes its colours from the style, so a theme change needs no painter change', () => {
      const { ctx, calls } = recordingContext()
      const other: PaintStyle = { ...STYLE, background: '#000000', anchorStroke: '#ff0000' }

      paintCanvas(ctx, SIZE, scene({ anchors: SQUARE }), other)

      expect(calls[1]?.fillStyle).toBe('#000000')
      expect(calls.find((call) => call.op === 'arc')?.strokeStyle).toBe('#ff0000')
    })

    it('paints the same pixels for the same scene, twice', () => {
      const first = recordingContext()
      const second = recordingContext()
      const same = scene({ rings: [SQUARE], anchors: SQUARE, selected: new Set([1]) })

      paintCanvas(first.ctx, SIZE, same, STYLE)
      paintCanvas(second.ctx, SIZE, same, STYLE)

      expect(second.calls).toEqual(first.calls)
    })
  })

  describe('managed errors', () => {
    it('paints an empty document without drawing a path or a handle', () => {
      const { ctx, calls } = recordingContext()

      paintCanvas(ctx, SIZE, scene(), STYLE)

      expect(calls.filter((call) => call.op === 'arc')).toHaveLength(0)
      expect(calls.filter((call) => call.op === 'closePath')).toHaveLength(0)
      expect(ops(calls)).toContain('fillRect')
    })

    it('skips a ring of one point rather than stroking a path that draws nothing', () => {
      const { ctx, calls } = recordingContext()

      paintCanvas(ctx, SIZE, scene({ rings: [[[10, 10]]] }), STYLE)

      expect(ops(calls)).not.toContain('moveTo')
    })

    it('skips an empty ring', () => {
      const { ctx, calls } = recordingContext()

      paintCanvas(ctx, SIZE, scene({ rings: [[]] }), STYLE)

      // No ring is drawn, so nothing moves the pen: `moveTo` is the honest marker here.
      expect(ops(calls)).not.toContain('moveTo')
    })
  })

  describe('unmanaged errors', () => {
    // L4: N/A for async — the painter awaits nothing and catches nothing. Below is the hostile input.
    it('draws a handle at a position that is not a position, rather than skipping it silently', () => {
      const { ctx, calls } = recordingContext()

      paintCanvas(ctx, SIZE, scene({ anchors: [[Number.NaN, 10]] }), STYLE)

      // A real context draws nothing for NaN, so the defect shows as a missing handle on screen rather
      // than as a handle in the wrong place. Dropping it here would hide which anchor was broken.
      expect(calls.filter((call) => call.op === 'arc')).toHaveLength(1)
      expect(calls.find((call) => call.op === 'arc')?.args[0]).toBeNaN()
    })

    it('still clears and backs a canvas of no size', () => {
      const { ctx, calls } = recordingContext()

      paintCanvas(ctx, { width: 0, height: 0 }, scene(), STYLE)

      expect(calls[0]?.args).toEqual([0, 0, 0, 0])
    })
  })

  describe('edge cases', () => {
    // The dev, 2026-10-15: the aimed territory's extent outline, over the thin ones.
    it('strokes the extent outline at twice the edit width, as open runs, after the rings', () => {
      const { ctx, calls } = recordingContext()

      paintCanvas(ctx, SIZE, scene({ rings: [SQUARE], extentOutline: [SQUARE] }), STYLE)

      const lastRingClose = ops(calls).lastIndexOf('closePath')
      const strokes = calls.filter((call) => call.op === 'stroke')
      const outline = strokes[strokes.length - 1]
      if (outline === undefined) throw new Error('nothing was stroked')
      expect(outline.lineWidth).toBe(2)
      expect(calls.indexOf(outline)).toBeGreaterThan(lastRingClose)
      expect(ops(calls.slice(lastRingClose + 1))).not.toContain('closePath')
    })

    it('strokes no extent outline when nobody is aimed', () => {
      const { ctx, calls } = recordingContext()
      paintCanvas(ctx, SIZE, scene({ rings: [SQUARE] }), STYLE)
      expect(calls.filter((call) => call.op === 'stroke').every((c) => c.lineWidth === 1)).toBe(
        true
      )
    })

    it('puts the handles above the outlines, or they could not be aimed at', () => {
      const { ctx, calls } = recordingContext()

      paintCanvas(ctx, SIZE, scene({ rings: [SQUARE], anchors: SQUARE }), STYLE)

      const lastRingOp = ops(calls).lastIndexOf('closePath')
      const firstHandle = ops(calls).indexOf('arc')

      expect(firstHandle).toBeGreaterThan(lastRingOp)
    })

    it('puts the background behind the outlines', () => {
      const { ctx, calls } = recordingContext()

      paintCanvas(ctx, SIZE, scene({ rings: [SQUARE] }), STYLE)
      const order = ops(calls)

      expect(order.indexOf('fillRect')).toBeLessThan(order.indexOf('moveTo'))
    })

    it('ignores a selection naming anchors that are not there', () => {
      const { ctx, calls } = recordingContext()

      paintCanvas(ctx, SIZE, scene({ anchors: SQUARE, selected: new Set([99]) }), STYLE)

      const arcs = calls.filter((call) => call.op === 'arc')

      expect(arcs).toHaveLength(4)
      expect(arcs.every((arc) => arc.fillStyle === '#ffffff')).toBe(true)
    })
  })
  describe('the vector layers', () => {
    it('draws them under the view’s transform instead of projecting them', () => {
      const { ctx, calls } = recordingContext()

      paintCanvas(ctx, SIZE, withVectors(), STYLE)

      const transforms = calls.filter((call) => call.op === 'setTransform')

      // Set once for the layers, and the coordinates go through untouched: 125 000 points remapped in
      // JavaScript would allocate about 2 MB on every pointermove of a pan.
      expect(transforms[0]?.args).toEqual([2, 0, 0, 2, 7, 9])
      expect(calls.some((call) => call.op === 'moveTo' && call.args[0] === 0)).toBe(true)
    })

    it('puts the transform back, so nothing else is magnified', () => {
      const { ctx, calls } = recordingContext()

      paintCanvas(ctx, SIZE, withVectors(), STYLE)

      const transforms = calls.filter((call) => call.op === 'setTransform')
      const handles = calls.findIndex((call) => call.op === 'arc')
      const lastTransform = calls.map((call) => call.op).lastIndexOf('setTransform')

      // The trap this test exists for. Everything else on this canvas arrives in screen pixels, so a
      // transform left in place would scale the handles and the outlines — a defect that
      // reads as a styling mistake and is not. Identity, and before anything else is drawn.
      expect(transforms.at(-1)?.args).toEqual([1, 0, 0, 1, 0, 0])
      if (handles !== -1) expect(lastTransform).toBeLessThan(handles)
    })

    it('divides the stroke widths by the scale, the widths being in screen pixels', () => {
      const { ctx, calls } = recordingContext()

      paintCanvas(ctx, SIZE, withVectors(4), STYLE)

      const strokes = calls.filter((call) => call.op === 'stroke')

      // Without this a river at zoom 8 is eight times too thick — and the error grows with the zoom, so
      // it looks right in the opening view, which is the only one anyone checks.
      expect(strokes.some((call) => call.lineWidth === STYLE.riverWidthMajor / 4)).toBe(true)
      expect(strokes.some((call) => call.lineWidth === STYLE.coastWidth / 4)).toBe(true)
    })

    it('draws a major river thicker than a minor one, the atlas’s width by rank', () => {
      const { ctx, calls } = recordingContext()
      const bounds = { left: 1, top: 1, right: 5, bottom: 5 }
      const points: [number, number][] = [
        [1, 1],
        [5, 5],
      ]
      const twoRanks = scene({
        vectors: {
          coast: [],
          rivers: [
            { points, bounds, rank: 9 },
            { points, bounds, rank: 1 },
          ],
          scale: 1,
          originX: 0,
          originY: 0,
        },
      })

      paintCanvas(ctx, SIZE, twoRanks, STYLE)
      // The rivers' strokes come first, the major one first; the coastline's follows them.
      const widths = calls.filter((call) => call.op === 'stroke').map((call) => call.lineWidth)

      expect(widths.slice(0, 2)).toEqual([STYLE.riverWidthMajor, STYLE.riverWidthMinor])
    })

    it('strokes each layer once, not once per contour', () => {
      const { ctx, calls } = recordingContext()
      const many = scene({
        vectors: {
          coast: Array.from({ length: 50 }, () => ({
            points: [[0, 0] as const],
            closed: false,
            bounds: { left: 0, top: 0, right: 0, bottom: 0 },
          })),
          rivers: [],
          scale: 1,
          originX: 0,
          originY: 0,
        },
      })

      paintCanvas(ctx, SIZE, many, STYLE)

      // A 2D context pays per `stroke()`, not per sub-path: 2 029 contours in one call rather than
      // 2 029 calls is the other half of what chaining bought.
      expect(calls.filter((call) => call.op === 'stroke').length).toBeLessThan(6)
    })

    it('skips a contour whose box is off screen, without looking at its points', () => {
      const { ctx, calls } = recordingContext()
      const faraway = scene({
        vectors: {
          coast: [
            {
              points: Array.from({ length: 500 }, (_, i) => [9000 + i, 9000] as const),
              closed: false,
              bounds: { left: 9000, top: 9000, right: 9500, bottom: 9000 },
            },
          ],
          rivers: [],
          scale: 1,
          originX: 0,
          originY: 0,
        },
      })

      paintCanvas(ctx, SIZE, faraway, STYLE)

      // One comparison instead of 500 lineTo calls. Zoomed over France this is what skips the Baltic,
      // the Aegean and the Caspian — each otherwise traced in full into a path that clips them away.
      expect(calls.some((call) => call.op === 'lineTo')).toBe(false)
      expect(calls.some((call) => call.op === 'moveTo')).toBe(false)
    })

    it('still draws a contour that only partly overlaps the view', () => {
      const { ctx, calls } = recordingContext()
      const straddling = scene({
        vectors: {
          coast: [
            {
              points: [
                [-50, 10],
                [50, 10],
              ],
              closed: false,
              bounds: { left: -50, top: 10, right: 50, bottom: 10 },
            },
          ],
          rivers: [],
          scale: 1,
          originX: 0,
          originY: 0,
        },
      })

      paintCanvas(ctx, SIZE, straddling, STYLE)

      // Culling must be conservative: a coast running in from off screen is the normal case, and
      // dropping it would make the map end at the window's edge.
      expect(calls.some((call) => call.op === 'moveTo')).toBe(true)
    })

    it('drops points too close together to move a screen pixel, when zoomed out', () => {
      const { ctx, calls } = recordingContext()
      // Twenty points spread over two backdrop pixels, at a quarter scale: half a screen pixel in
      // total. Nineteen of them cannot change a single pixel.
      const dense = scene({
        vectors: {
          coast: [
            {
              points: Array.from({ length: 20 }, (_, i) => [i * 0.1, 0] as const),
              closed: false,
              bounds: { left: 0, top: 0, right: 2, bottom: 0 },
            },
          ],
          rivers: [],
          scale: 0.25,
          originX: 0,
          originY: 0,
        },
      })

      paintCanvas(ctx, SIZE, dense, STYLE)

      // The trap underneath this one: comparing each point to its **predecessor** rather than to the
      // last point actually kept decimates almost nothing on a dense run — every step is small, but
      // they accumulate. The comparison has to be against what was kept.
      expect(calls.filter((call) => call.op === 'lineTo')).toHaveLength(1)
    })

    it('measures the gap from the last point kept, not from the one before', () => {
      const { ctx, calls } = recordingContext()
      // Twenty points one backdrop pixel apart, at a quarter scale: each step is a quarter of a screen
      // pixel, but four of them make a whole one. So the run must keep roughly one point in four.
      const marching = scene({
        vectors: {
          coast: [
            {
              points: Array.from({ length: 20 }, (_, i) => [i, 0] as const),
              closed: false,
              bounds: { left: 0, top: 0, right: 19, bottom: 0 },
            },
          ],
          rivers: [],
          scale: 0.25,
          originX: 0,
          originY: 0,
        },
      })

      paintCanvas(ctx, SIZE, marching, STYLE)

      const kept = calls.filter((call) => call.op === 'lineTo').length

      // **This is the test that separates the two implementations**, and the obvious one does not:
      // comparing each point to its predecessor drops everything here (no single step clears the
      // threshold) and leaves a straight line from the first point to the last — a coast reduced to a
      // chord. The neighbouring 'drops points too close together' case cannot see it, because there the
      // *cumulative* span also stays under the threshold, so both versions answer the same. Verified by
      // replaying the predecessor version: it passes that one and fails this.
      expect(kept).toBeGreaterThan(3)
      expect(kept).toBeLessThan(8)
    })

    it('keeps every point that is at least a screen pixel from the last one kept', () => {
      const { ctx, calls } = recordingContext()
      // One backdrop pixel apart at scale 8 is eight screen pixels apart: all distinguishable.
      const spread = scene({
        vectors: {
          coast: [
            {
              points: Array.from({ length: 20 }, (_, i) => [i, 0] as const),
              closed: false,
              bounds: { left: 0, top: 0, right: 19, bottom: 0 },
            },
          ],
          rivers: [],
          scale: 8,
          originX: 0,
          originY: 0,
        },
      })

      paintCanvas(ctx, SIZE, spread, STYLE)

      // The threshold is a **screen** pixel, not a zoom level — a distinction the first version of this
      // test got wrong, expecting magnification alone to keep everything. At scale 8 points a tenth of
      // a backdrop pixel apart are still only eight tenths of a screen pixel apart, and the code was
      // right to drop them. Decimating what the reader *can* separate is the real defect, and this is
      // the case that catches it.
      expect(calls.filter((call) => call.op === 'lineTo')).toHaveLength(19)
    })

    it('never drops the last point of a run', () => {
      const { ctx, calls } = recordingContext()
      const run = scene({
        vectors: {
          coast: [
            {
              points: [
                [0, 0],
                [100, 0],
                [100.01, 0],
              ],
              closed: true,
              bounds: { left: 0, top: 0, right: 100.01, bottom: 0 },
            },
          ],
          rivers: [],
          scale: 0.25,
          originX: 0,
          originY: 0,
        },
      })

      paintCanvas(ctx, SIZE, run, STYLE)

      const drawn = calls.filter((call) => call.op === 'lineTo').map((call) => call.args[0])

      // Dropping it shortens an open coast by up to a pixel on every repaint and, worse, leaves a
      // closed ring's final segment to be invented by its closing across a gap that is not there.
      expect(drawn).toContain(100.01)
    })

    // Chrome reads the whole path again at each `closePath`: over the coastline's thousands of islands, 230 ms a repaint.
    it('closes an island by a line to its first point, never by closePath', () => {
      const { ctx, calls } = recordingContext()
      const island: Point[] = [
        [10, 10],
        [60, 10],
        [60, 60],
      ]
      const run = scene({
        vectors: {
          coast: [
            { points: island, bounds: { left: 10, top: 10, right: 60, bottom: 60 }, closed: true },
          ],
          rivers: [],
          scale: 1,
          originX: 0,
          originY: 0,
        },
      })

      paintCanvas(ctx, SIZE, run, STYLE)

      const lines = calls.filter((call) => call.op === 'lineTo').map((call) => call.args)
      expect(lines.at(-1)).toEqual([10, 10])
      expect(ops(calls)).not.toContain('closePath')
    })

    it('draws nothing and sets no transform when the layers have not loaded', () => {
      const { ctx, calls } = recordingContext()

      paintCanvas(ctx, SIZE, scene({ vectors: null }), STYLE)

      expect(calls.some((call) => call.op === 'setTransform')).toBe(false)
    })

    it('refuses a scale of zero rather than collapsing the map to a point', () => {
      const { ctx, calls } = recordingContext()

      paintCanvas(ctx, SIZE, withVectors(0), STYLE)

      // A zero scale would divide the stroke widths by zero and map every point onto the origin. It
      // cannot arrive from the viewport, which clamps — this is the guard for the day something else
      // writes one.
      expect(calls.some((call) => call.op === 'setTransform')).toBe(false)
    })
  })
})

describe('painter — fills and handles', () => {
  describe('happy path', () => {
    // The atlas's tint: the colour at full strength, blended into the relief, and the blend reset after.
    it('fills a territory in its colour in overlay, then restores normal compositing', () => {
      const { ctx, calls } = recordingContext()
      paintCanvas(ctx, SIZE, scene({ fills: [{ rings: [SQUARE], colour: '#54719b' }] }), STYLE)
      const fill = calls.find((call) => call.op === 'fill' && call.fillStyle === '#54719b')
      expect(fill?.globalCompositeOperation).toBe('overlay')
      expect(fill?.args).toEqual(['evenodd'])
      expect(ctx.globalCompositeOperation).toBe('source-over')
    })

    // ATLAS-398, CARTO-602: a band is a grey image multiplied over the fill already blended, clipped by the territory's own
    // outline. Mutation: drawing the image in the fills' blend, or unclipped, or in place of the fill, fails here.
    it('fills a banded territory first, then draws its band clipped by its outline in multiply', () => {
      const { ctx, calls } = recordingContext()
      const image = {} as CanvasImageSource
      const layers = { ...DEFAULT_LAYERS, fills: { ...DEFAULT_LAYERS.fills, opacity: 40 } }
      paintCanvas(
        ctx,
        SIZE,
        scene({
          fills: [
            {
              rings: [SQUARE],
              colour: '#54719b',
              band: { image, rect: { x: 90, y: 90, width: 120, height: 120 } },
            },
          ],
          layers,
        }),
        STYLE
      )
      const order = ops(calls)
      const filled = calls.findIndex((call) => call.op === 'fill' && call.fillStyle === '#54719b')
      const drawn = calls.findIndex((call) => call.op === 'drawImage' && call.args[0] === image)
      expect(filled).toBeGreaterThan(-1)
      expect(calls[filled]?.globalCompositeOperation).toBe(STYLE.fillBlend)
      expect(drawn).toBeGreaterThan(filled)
      expect(order.lastIndexOf('clip', drawn)).toBeGreaterThan(order.lastIndexOf('save', drawn))
      expect(order.lastIndexOf('save', drawn)).toBeGreaterThan(filled)
      expect(order.indexOf('restore', drawn)).toBeGreaterThan(drawn)
      expect(calls[drawn]?.args.slice(1)).toEqual([90, 90, 120, 120])
      expect(calls[drawn]?.globalCompositeOperation).toBe('multiply')
      expect(calls[drawn]?.globalAlpha).toBeCloseTo(0.4)
    })

    // As the atlas bakes it: the tint on the relief, the coastline drawn over the tint.
    it('fills before it strokes the coastline, so the shore is not tinted', () => {
      const { ctx, calls } = recordingContext()
      const run = {
        points: [
          [0, 0],
          [10, 0],
          [10, 10],
        ] as [number, number][],
        bounds: { left: 0, top: 0, right: 10, bottom: 10 },
      }
      paintCanvas(
        ctx,
        SIZE,
        scene({
          fills: [{ rings: [SQUARE], colour: '#54719b' }],
          vectors: { coast: [run], rivers: [], scale: 1, originX: 0, originY: 0 },
        }),
        STYLE
      )
      const fillAt = calls.findIndex((call) => call.op === 'fill' && call.fillStyle === '#54719b')
      const coastAt = calls.findIndex(
        (call) => call.op === 'stroke' && call.strokeStyle === STYLE.coastStroke
      )
      expect(fillAt).toBeGreaterThan(-1)
      expect(coastAt).toBeGreaterThan(fillAt)
      expect(calls[coastAt]?.globalCompositeOperation).toBe('source-over')
    })
  })

  describe('variants', () => {
    it('draws a neighbour’s anchor as a small blue dot, under the handles', () => {
      const { ctx, calls } = recordingContext()
      paintCanvas(ctx, SIZE, scene({ anchors: SQUARE, handles: [0], snapAnchors: [2] }), STYLE)
      const arcs = calls.filter((call) => call.op === 'arc')
      expect(arcs.map((call) => call.args.slice(0, 3))).toEqual([
        [200, 200, 2],
        [100, 100, 4],
      ])
      const dot = calls.findIndex((call) => call.op === 'fill' && call.fillStyle === '#5b93d6')
      expect(dot).toBeGreaterThan(-1)
    })

    it('skips a neighbour’s anchor that falls off the canvas', () => {
      const { ctx, calls } = recordingContext()
      const anchors: Point[] = [...SQUARE, [900, 100], [100, -10]]
      paintCanvas(ctx, SIZE, scene({ anchors, handles: [], snapAnchors: [0, 4, 5] }), STYLE)
      const arcs = calls.filter((call) => call.op === 'arc')
      expect(arcs.map((call) => call.args.slice(0, 2))).toEqual([[100, 100]])
    })

    it('draws a handle only for the anchors it is told to', () => {
      const { ctx, calls } = recordingContext()
      paintCanvas(ctx, SIZE, scene({ anchors: SQUARE, handles: [2] }), STYLE)
      const arcs = calls.filter((call) => call.op === 'arc')
      expect(arcs.map((call) => call.args.slice(0, 2))).toEqual([[200, 200]])
    })
  })

  describe('managed errors', () => {
    it('skips a ring of two points, which encloses nothing', () => {
      const { ctx, calls } = recordingContext()
      paintCanvas(
        ctx,
        SIZE,
        scene({ fills: [{ rings: [SQUARE.slice(0, 2)], colour: '#123456' }] }),
        STYLE
      )
      expect(calls.filter((call) => call.op === 'lineTo' && call.fillStyle === '#123456')).toEqual(
        []
      )
    })
  })

  describe('unmanaged errors', () => {
    it('skips a handle index past the anchor table', () => {
      const { ctx, calls } = recordingContext()
      paintCanvas(ctx, SIZE, scene({ anchors: SQUARE, handles: [9] }), STYLE)
      expect(calls.filter((call) => call.op === 'arc')).toEqual([])
    })
  })

  describe('edge cases', () => {
    // H-07 — a ring inside another is a hole: one path, filled even-odd.
    it('fills all of a territory’s rings in one path', () => {
      const { ctx, calls } = recordingContext()
      const inner: Point[] = [
        [120, 120],
        [180, 120],
        [180, 180],
      ]
      paintCanvas(
        ctx,
        SIZE,
        scene({ fills: [{ rings: [SQUARE, inner], colour: '#54719b' }] }),
        STYLE
      )
      expect(
        calls.filter((call) => call.op === 'fill' && call.fillStyle === '#54719b')
      ).toHaveLength(1)
      expect(
        calls.filter((call) => call.op === 'moveTo' && call.fillStyle === '#54719b')
      ).toHaveLength(2)
    })
  })
})

const strokesOf = (calls: Call[]) =>
  calls.filter((call) => call.op === 'stroke' && call.strokeStyle !== STYLE.pathStroke)

// The borders of 2026-10-13, drawn since CARTO-602 as the atlas draws them: three kinds, each its stroke.
describe('painter — borders', () => {
  const RUN: Point[] = [
    [100, 100],
    [200, 100],
    [300, 150],
  ]
  const { state, vassal, frontier } = STYLE.borders
  const SOLID = {
    pattern: 'solid',
    cased: true,
    weight: 1,
    color: null,
    scale: null,
    opacity: null,
  } as const
  const DOTTED = {
    pattern: 'dotted',
    cased: true,
    weight: 1,
    color: null,
    scale: null,
    opacity: null,
  } as const
  const border = (
    kind: BorderKind,
    hand: BorderHand = SOLID,
    layer: 'borders' | 'unclaimed' = 'borders'
  ): CanvasScene['borders'][number] => ({ points: RUN, hand, kind, layer })
  const LAYERS_AT_40 = { ...DEFAULT_LAYERS, borders: { visible: true, opacity: 40 } }

  describe('happy path', () => {
    it('draws a border between states as its core inside its casing, casing first', () => {
      const { ctx, calls } = recordingContext()
      paintCanvas(ctx, SIZE, scene({ borders: [border('state')] }), STYLE)
      expect(strokesOf(calls).map((call) => [call.strokeStyle, call.lineWidth])).toEqual([
        [state.edgeColor, state.edgeWidth],
        [state.coreColor, state.coreWidth],
      ])
    })

    it('draws a border between states at 25 % of its layer’s opacity', () => {
      const { ctx, calls } = recordingContext()
      paintCanvas(ctx, SIZE, scene({ borders: [border('state')], layers: LAYERS_AT_40 }), STYLE)
      const alphas = strokesOf(calls).map((call) => call.globalAlpha)
      expect(alphas).toHaveLength(2)
      for (const alpha of alphas) expect(alpha).toBeCloseTo(0.4 * 0.25)
    })
  })

  describe('variants', () => {
    it('draws a border between vassals as one solid black line at 5 % of its layer’s opacity', () => {
      const { ctx, calls } = recordingContext()
      paintCanvas(ctx, SIZE, scene({ borders: [border('vassal')], layers: LAYERS_AT_40 }), STYLE)
      const strokes = strokesOf(calls)
      expect(strokes.map((call) => [call.strokeStyle, call.lineWidth, call.lineDash])).toEqual([
        ['#000000', vassal.width, []],
      ])
      expect(strokes[0]?.globalAlpha).toBeCloseTo(0.4 * 0.05)
    })

    // Mutation: dashing a vassal's line by its hand, as before CARTO-602, fails here.
    it('draws a border between vassals undashed even when its hand is dotted', () => {
      const { ctx, calls } = recordingContext()
      paintCanvas(ctx, SIZE, scene({ borders: [border('vassal', DOTTED)] }), STYLE)
      const strokes = strokesOf(calls)
      expect(strokes).toHaveLength(1)
      expect(strokes[0]?.lineDash).toEqual([])
    })

    it('draws the frontier as one stroke in its colour at 75 % of its layer’s opacity', () => {
      const { ctx, calls } = recordingContext()
      const layers = { ...DEFAULT_LAYERS, unclaimed: { visible: true, opacity: 40 } }
      paintCanvas(
        ctx,
        SIZE,
        scene({ borders: [border('frontier', SOLID, 'unclaimed')], layers }),
        STYLE
      )
      const strokes = strokesOf(calls)
      expect(strokes.map((call) => [call.strokeStyle, call.lineWidth, call.lineDash])).toEqual([
        [frontier.color, frontier.width, []],
      ])
      expect(strokes[0]?.globalAlpha).toBeCloseTo(0.4 * 0.75)
    })

    // CARTO-665: the author's ink and weight, as the atlas draws them (`borderStrokes.withInk`).
    it('inks a border between states in its core, cases it the other way, widens it, opaque', () => {
      const { ctx, calls } = recordingContext()
      const inked = { ...SOLID, color: '#aa2200', scale: 2 }
      paintCanvas(ctx, SIZE, scene({ borders: [border('state', inked)] }), STYLE)
      const strokes = strokesOf(calls)
      expect(strokes.map((call) => [call.strokeStyle, call.lineWidth])).toEqual([
        ['#f3e7cd', state.edgeWidth * 2],
        ['#aa2200', state.coreWidth * 2],
      ])
      expect(strokes[0]?.globalAlpha).toBeCloseTo(1)
    })

    // The dev, 2026-12-09: a chosen weight is a thickness, the same on any border — not a factor of the vassals' thin line.
    it('inks a border between vassals whole, as wide as a border between states of that weight', () => {
      const { ctx, calls } = recordingContext()
      const inked = { ...SOLID, color: '#aa2200', scale: 0.5 }
      paintCanvas(ctx, SIZE, scene({ borders: [border('vassal', inked)] }), STYLE)
      const strokes = strokesOf(calls)
      expect(strokes.map((call) => [call.strokeStyle, call.lineWidth])).toEqual([
        ['#aa2200', state.edgeWidth * 0.5],
      ])
      expect(strokes[0]?.globalAlpha).toBeCloseTo(1)
    })

    // The dev, 2026-12-08: the opacity the author set, in place of opaque or the rule's.
    it('draws a border at the opacity its author set, inked or not', () => {
      const { ctx, calls } = recordingContext()
      const faint = { ...SOLID, color: '#aa2200', opacity: 0.4 }
      const plain = { ...SOLID, opacity: 0.7 }
      paintCanvas(
        ctx,
        SIZE,
        scene({ borders: [border('state', faint), border('vassal', plain)] }),
        STYLE
      )
      const alphas = strokesOf(calls).map((call) => call.globalAlpha)
      expect(alphas[0]).toBeCloseTo(0.4)
      expect(alphas[1]).toBeCloseTo(0.4)
      expect(alphas[2]).toBeCloseTo(0.7)
    })

    it('dashes a border between states whose hand is dotted, then clears the dash for what follows', () => {
      const { ctx, calls } = recordingContext()
      paintCanvas(ctx, SIZE, scene({ borders: [border('state', DOTTED)] }), STYLE)
      const strokes = strokesOf(calls)
      expect(strokes).toHaveLength(2)
      for (const stroke of strokes)
        expect(stroke.lineDash).toEqual([state.edgeWidth * 6, state.edgeWidth * 3])
      expect(calls.filter((call) => call.op === 'setLineDash').at(-1)?.args).toEqual([])
    })

    it('draws a lighter hand at the style’s widths, its weight no longer read', () => {
      const { ctx, calls } = recordingContext()
      const hand = {
        pattern: 'solid',
        cased: true,
        weight: 0.5,
        color: null,
        scale: 1,
        opacity: null,
      } as const
      paintCanvas(ctx, SIZE, scene({ borders: [border('state', hand)] }), STYLE)
      expect(strokesOf(calls).map((call) => call.lineWidth)).toEqual([
        state.edgeWidth,
        state.coreWidth,
      ])
    })
  })

  describe('managed errors', () => {
    it('draws nothing for a coast, whose line the coastline already is', () => {
      const { ctx, calls } = recordingContext()
      const hand = {
        pattern: 'none',
        cased: false,
        weight: 1,
        color: null,
        scale: 1,
        opacity: null,
      } as const
      paintCanvas(
        ctx,
        SIZE,
        scene({
          borders: [border('state', hand), border('vassal', hand), border('frontier', hand)],
        }),
        STYLE
      )
      expect(strokesOf(calls)).toEqual([])
    })
  })

  // L4: N/A — the scene hands only projected points; a run with a missing anchor arrives shorter.

  describe('edge cases', () => {
    it('draws the borders under the edit outlines, so the tool’s blue stays on top', () => {
      const { ctx, calls } = recordingContext()
      paintCanvas(ctx, SIZE, scene({ rings: [SQUARE], borders: [border('state')] }), STYLE)
      const core = calls.findIndex(
        (call) => call.op === 'stroke' && call.strokeStyle === state.coreColor
      )
      const outline = calls.findIndex(
        (call) => call.op === 'stroke' && call.strokeStyle === STYLE.pathStroke
      )
      expect(core).toBeGreaterThan(-1)
      expect(outline).toBeGreaterThan(core)
    })

    it('doubles a contested hand with a casing line a third of the core down its middle', () => {
      const { ctx, calls } = recordingContext()
      const hand = {
        pattern: 'double',
        cased: true,
        weight: 1,
        color: null,
        scale: 1,
        opacity: null,
      } as const
      paintCanvas(ctx, SIZE, scene({ borders: [border('state', hand)] }), STYLE)
      expect(strokesOf(calls).at(-1)?.lineWidth).toBeCloseTo(state.coreWidth / 3)
      expect(strokesOf(calls)).toHaveLength(3)
    })

    it('hands the context back at full opacity after a faint border', () => {
      const { ctx } = recordingContext()
      paintCanvas(ctx, SIZE, scene({ borders: [border('vassal')] }), STYLE)
      expect(ctx.globalAlpha).toBe(1)
    })
  })
})

// {Layers}, 2026-10-13: an eye hides a layer, a slider sets its opacity.
describe('painter — layers', () => {
  const RUN: Point[] = [
    [100, 100],
    [200, 100],
  ]
  const hand = {
    pattern: 'solid',
    cased: false,
    weight: 1,
    color: null,
    scale: 1,
    opacity: null,
  } as const
  const FRONTIER = STYLE.borders.frontier.color

  describe('happy path', () => {
    it('draws nothing of a hidden layer', () => {
      const { ctx, calls } = recordingContext()
      const layers = { ...DEFAULT_LAYERS, unclaimed: { visible: false, opacity: 100 } }
      paintCanvas(
        ctx,
        SIZE,
        scene({
          borders: [{ points: RUN, hand, kind: 'frontier' as const, layer: 'unclaimed' as const }],
          layers,
        }),
        STYLE
      )
      expect(calls.filter((call) => call.op === 'stroke' && call.strokeStyle === FRONTIER)).toEqual(
        []
      )
    })
  })

  describe('variants', () => {
    it('draws a layer at its opacity times the stroke’s own, then restores full opacity', () => {
      const { ctx, calls } = recordingContext()
      const layers = { ...DEFAULT_LAYERS, borders: { visible: true, opacity: 40 } }
      paintCanvas(
        ctx,
        SIZE,
        scene({
          borders: [{ points: RUN, hand, kind: 'frontier' as const, layer: 'borders' as const }],
          rings: [SQUARE],
          layers,
        }),
        STYLE
      )
      const at = calls.findIndex((call) => call.op === 'stroke' && call.strokeStyle === FRONTIER)
      const stroke = calls[at]
      // A ring stroked after the borders shows whether their opacity was put back — taken past the
      // border's own index, so no earlier stroke of the same colour can stand in for it.
      const ring = calls.find(
        (call, i) => i > at && call.op === 'stroke' && call.strokeStyle === STYLE.pathStroke
      )
      // The layer's opacity, under which the frontier's own is laid.
      expect(stroke?.globalAlpha).toBeCloseTo(0.4 * STYLE.borders.frontier.opacity)
      expect(ring?.globalAlpha).toBe(1)
    })
  })

  // L3/L4: N/A — the settings arrive from the slice, which clamps and refuses.

  describe('edge cases', () => {
    it('keeps the other layer of the borders when one is hidden', () => {
      const { ctx, calls } = recordingContext()
      const layers = { ...DEFAULT_LAYERS, unclaimed: { visible: false, opacity: 100 } }
      paintCanvas(
        ctx,
        SIZE,
        scene({
          borders: [{ points: RUN, hand, kind: 'frontier' as const, layer: 'borders' as const }],
          layers,
        }),
        STYLE
      )
      expect(
        calls.filter((call) => call.op === 'stroke' && call.strokeStyle === FRONTIER)
      ).toHaveLength(1)
    })
  })
})

// A tribe's colour fades at its limit, composited like a fill (the dev, 2026-10-18; ATLAS-258).
describe('paintCanvas — a tribe’s fade', () => {
  const IMAGE = { kind: 'tribe image' } as unknown as CanvasImageSource
  const FEATHER = { image: IMAGE, rect: { x: 10, y: 20, width: 30, height: 40 } }
  const drawsOf = (calls: Call[]) =>
    calls.filter((call) => call.op === 'drawImage' && call.args[0] === IMAGE)

  describe('happy path', () => {
    it('draws the tribe’s image over its rectangle on screen', () => {
      const { ctx, calls } = recordingContext()
      paintCanvas(ctx, SIZE, scene({ tribeFeathers: [FEATHER] }), STYLE)
      expect(drawsOf(calls).map((call) => call.args.slice(1))).toEqual([[10, 20, 30, 40]])
    })
  })

  describe('variants', () => {
    it('composites it as a fill: the fills’ blend, at the fills’ layer opacity', () => {
      const { ctx, calls } = recordingContext()
      const layers = { ...DEFAULT_LAYERS, fills: { ...DEFAULT_LAYERS.fills, opacity: 40 } }
      paintCanvas(ctx, SIZE, scene({ tribeFeathers: [FEATHER], layers }), STYLE)
      const [drawn] = drawsOf(calls)
      expect(drawn?.globalCompositeOperation).toBe(STYLE.fillBlend)
      expect(drawn?.globalAlpha).toBeCloseTo(0.4)
    })

    it('draws it after the fills and before the borders', () => {
      const { ctx, calls } = recordingContext()
      paintCanvas(
        ctx,
        SIZE,
        scene({
          fills: [{ rings: [SQUARE], colour: '#aa0000' }],
          tribeFeathers: [FEATHER],
          borders: [
            {
              points: SQUARE,
              hand: {
                pattern: 'solid',
                cased: true,
                weight: 1,
                color: null,
                scale: 1,
                opacity: null,
              } as const,
              kind: 'state' as const,
              layer: 'borders' as const,
            },
          ],
        }),
        STYLE
      )
      const fill = calls.findIndex((call) => call.op === 'fill' && call.fillStyle === '#aa0000')
      const tribe = calls.findIndex((call) => call.op === 'drawImage' && call.args[0] === IMAGE)
      const border = calls.findIndex(
        (call) => call.op === 'stroke' && call.strokeStyle === STYLE.borders.state.edgeColor
      )
      expect(fill).toBeLessThan(tribe)
      expect(tribe).toBeLessThan(border)
    })

    it('leaves the blend reset for what is drawn after it', () => {
      const { ctx, calls } = recordingContext()
      paintCanvas(ctx, SIZE, scene({ tribeFeathers: [FEATHER], rings: [SQUARE] }), STYLE)
      const blue = calls.find(
        (call) => call.op === 'stroke' && call.strokeStyle === STYLE.pathStroke
      )
      expect(blue?.globalCompositeOperation).toBe('source-over')
      expect(blue?.globalAlpha).toBe(1)
    })
  })

  describe('managed errors', () => {
    it('draws nothing when the fills’ layer is hidden', () => {
      const { ctx, calls } = recordingContext()
      const layers = { ...DEFAULT_LAYERS, fills: { ...DEFAULT_LAYERS.fills, visible: false } }
      paintCanvas(ctx, SIZE, scene({ tribeFeathers: [FEATHER], layers }), STYLE)
      expect(drawsOf(calls)).toHaveLength(0)
    })
  })

  describe('unmanaged errors', () => {
    // L4: N/A — the painter draws what it is handed; the image was made by the cache.
    it('draws nothing for no tribe', () => {
      const { ctx, calls } = recordingContext()
      paintCanvas(ctx, SIZE, scene(), STYLE)
      expect(calls.filter((call) => call.op === 'drawImage')).toHaveLength(0)
    })
  })

  describe('edge cases', () => {
    it('strokes no dashed outline for a tribe any more', () => {
      const { ctx, calls } = recordingContext()
      paintCanvas(ctx, SIZE, scene({ tribeFeathers: [FEATHER] }), STYLE)
      expect(calls.filter((call) => call.op === 'setLineDash' && call.args.length > 0)).toEqual([])
    })
  })
})

// CARTO-364 — the overlaps are part of the tint: under the fills' layer, after the tribes, before the borders.
describe('paintCanvas — the overlaps hatched', () => {
  const HATCH = {
    rings: [
      [
        [10, 10],
        [30, 10],
        [30, 30],
      ] as const,
    ],
    colours: ['#0000ff', '#ffff00'],
  }

  it('clips to each overlap and hatches it', () => {
    const { ctx, calls } = recordingContext()
    paintCanvas(ctx, SIZE, scene({ hatches: [HATCH] }), STYLE)

    expect(ops(calls)).toContain('clip')
  })

  it('hatches nothing when the fills’ layer is hidden', () => {
    const { ctx, calls } = recordingContext()
    const layers = { ...DEFAULT_LAYERS, fills: { visible: false, opacity: 100 } }
    paintCanvas(ctx, SIZE, scene({ hatches: [HATCH], layers }), STYLE)

    expect(ops(calls)).not.toContain('clip')
  })

  it('hands the context back at full opacity', () => {
    const { ctx } = recordingContext()
    const layers = { ...DEFAULT_LAYERS, fills: { visible: true, opacity: 40 } }
    paintCanvas(ctx, SIZE, scene({ hatches: [HATCH], layers }), STYLE)

    expect(ctx.globalAlpha).toBe(1)
  })
})

// CARTO-397 — the edge the white arrow selected: the line between its two anchors, in the selection blue, as wide as a
// handle, under the handles.
describe('painter — the selected edge', () => {
  const anchors: Point[] = [
    [10, 20],
    [110, 20],
    [110, 80],
  ]

  describe('happy path', () => {
    it('strokes the line between its two anchors, in the selection blue and a handle wide', () => {
      const { ctx, calls } = recordingContext()

      paintCanvas(ctx, SIZE, scene({ anchors, selectedEdge: [0, 1] }), STYLE)

      const from = calls.findIndex(
        (call) => call.op === 'moveTo' && call.args[0] === 10 && call.args[1] === 20
      )
      expect(calls[from + 1]).toMatchObject({ op: 'lineTo', args: [110, 20] })
      const stroke = calls.slice(from).find((call) => call.op === 'stroke')
      expect(stroke).toMatchObject({
        strokeStyle: STYLE.anchorStroke,
        lineWidth: STYLE.anchorRadius,
      })
    })
  })

  describe('variants', () => {
    it('draws it before the handles, so they sit over it', () => {
      const { ctx, calls } = recordingContext()

      paintCanvas(ctx, SIZE, scene({ anchors, selectedEdge: [1, 2] }), STYLE)

      const edgeAt = calls.findIndex(
        (call) => call.op === 'moveTo' && call.args[0] === 110 && call.args[1] === 20
      )
      const firstHandle = calls.findIndex((call) => call.op === 'arc')
      expect(edgeAt).toBeGreaterThan(-1)
      expect(firstHandle).toBeGreaterThan(edgeAt)
    })
  })

  describe('managed errors', () => {
    it('draws nothing for an edge naming an anchor the table lacks', () => {
      const { ctx, calls } = recordingContext()

      paintCanvas(ctx, SIZE, scene({ anchors, selectedEdge: [1, 9] }), STYLE)

      expect(
        calls.some((call) => call.op === 'lineTo' && call.args[0] === 110 && call.args[1] === 20)
      ).toBe(false)
    })
  })

  // L4: N/A — two indices into the table the scene projected; the missing one is the managed case above.

  describe('edge cases', () => {
    it('draws no edge line with none selected', () => {
      const { ctx, calls } = recordingContext()

      paintCanvas(ctx, SIZE, scene({ anchors, selectedEdge: null }), STYLE)

      expect(
        calls.some((call) => call.op === 'moveTo' && call.args[0] === 10 && call.args[1] === 20)
      ).toBe(false)
    })
  })
})
