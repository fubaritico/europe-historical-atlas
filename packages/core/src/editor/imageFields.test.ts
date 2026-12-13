import { describe, expect, it } from 'vitest'

import { isImageAdjusted, transformValues, withTransformField } from './imageFields'

import type { ImageCorners } from './imageGeometry'

const RECT: ImageCorners = [
  [100, 50],
  [300, 50],
  [300, 150],
  [100, 150],
]

describe('transformValues', () => {
  it('reads a rectangle: its centre, its size, no turn and no slant', () => {
    const values = transformValues(RECT)
    expect(values.x).toBe(200)
    expect(values.y).toBe(100)
    expect(values.width).toBe(200)
    expect(values.height).toBe(100)
    expect(values.angle).toBeCloseTo(0, 9)
    expect(values.skew).toBeCloseTo(0, 9)
  })
})

describe('withTransformField', () => {
  it('moves the centre without changing anything else', () => {
    const next = withTransformField(RECT, 'x', 250)
    expect(next).not.toBeNull()
    if (next === null) return
    expect(transformValues(next)).toMatchObject({ x: 250, y: 100, width: 200, height: 100 })
  })

  it('sets a width about the centre, the height kept; and both when the ratio is kept', () => {
    const wide = withTransformField(RECT, 'width', 400)
    const both = withTransformField(RECT, 'width', 400, true)
    expect(wide && transformValues(wide)).toMatchObject({ x: 200, width: 400, height: 100 })
    expect(both && transformValues(both)).toMatchObject({ width: 400, height: 200 })
  })

  it('turns about the centre and reads the turn back, and sets a width on a turned picture', () => {
    const turned = withTransformField(RECT, 'angle', 30)
    expect(turned && transformValues(turned).angle).toBeCloseTo(30, 6)
    const wider = turned && withTransformField(turned, 'width', 300)
    expect(wider && transformValues(wider).height).toBeCloseTo(100, 6)
    expect(wider && transformValues(wider).width).toBeCloseTo(300, 6)
    expect(wider && transformValues(wider).angle).toBeCloseTo(30, 6)
  })

  it('slants the down axis, keeping the width, the height and the turn', () => {
    const slanted = withTransformField(RECT, 'skew', 20)
    const values = slanted && transformValues(slanted)
    expect(values?.skew).toBeCloseTo(20, 6)
    expect(values?.angle).toBeCloseTo(0, 6)
    expect(values?.width).toBeCloseTo(200, 6)
  })

  it('keeps a perspective: a trapezium stays one when its width is set', () => {
    const trapezium: ImageCorners = [
      [120, 50],
      [280, 50],
      [300, 150],
      [100, 150],
    ]
    const next = withTransformField(trapezium, 'width', 400)
    const [a, b] = next ?? []
    expect(a && b && b[1] - a[1]).toBeCloseTo(0, 9)
    expect(a && b && b[0] - a[0]).toBeGreaterThan(300)
  })

  it('refuses what is not a number, a size below one pixel and a slant past 89°', () => {
    expect(withTransformField(RECT, 'x', Number.NaN)).toBeNull()
    expect(withTransformField(RECT, 'width', 0)).toBeNull()
    expect(withTransformField(RECT, 'height', -5)).toBeNull()
    expect(withTransformField(RECT, 'skew', 90)).toBeNull()
  })
})

describe('isImageAdjusted', () => {
  const natural = { width: 200, height: 100 }
  const plain = { natural, corners: RECT }

  it('is false for a plate placed as it came, moved or scaled evenly', () => {
    expect(isImageAdjusted(plain)).toBe(false)
    expect(
      isImageAdjusted({
        natural,
        corners: [
          [0, 0],
          [400, 0],
          [400, 200],
          [0, 200],
        ],
      })
    ).toBe(false)
  })

  it('is true once an envelope, a stretch, its start or a merge is set', () => {
    expect(isImageAdjusted({ ...plain, warp: { style: 'arc' } })).toBe(true)
    expect(isImageAdjusted({ ...plain, stretch: 20 })).toBe(true)
    expect(isImageAdjusted({ ...plain, stretchStart: 10 })).toBe(true)
    expect(isImageAdjusted({ ...plain, mergedFrom: 'a' })).toBe(true)
  })

  it('is true for a turned box, a leaning one, and one that is no longer the picture’s shape', () => {
    expect(
      isImageAdjusted({
        natural,
        corners: [
          [0, 0],
          [100, 20],
          [80, 120],
          [-20, 100],
        ],
      })
    ).toBe(true)
    expect(
      isImageAdjusted({
        natural,
        corners: [
          [0, 0],
          [200, 0],
          [250, 100],
          [50, 100],
        ],
      })
    ).toBe(true)
    expect(
      isImageAdjusted({
        natural,
        corners: [
          [0, 0],
          [300, 0],
          [300, 100],
          [0, 100],
        ],
      })
    ).toBe(true)
  })
})
