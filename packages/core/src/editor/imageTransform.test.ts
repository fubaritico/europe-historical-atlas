import { describe, expect, it } from 'vitest'

import { cornerAt, cornerMoved, movedCorners } from './imageTransform'

import type { ImageCorners } from './imageGeometry'

const RECTANGLE: ImageCorners = [
  [0, 0],
  [100, 0],
  [100, 50],
  [0, 50],
]

describe('cornerAt', () => {
  it('finds the corner a point is on, within the radius', () => {
    expect(cornerAt(RECTANGLE, [3, 4], 8)).toBe(0)
    expect(cornerAt(RECTANGLE, [98, 52], 8)).toBe(2)
  })

  it('takes the nearest of two corners both within the radius', () => {
    const narrow: ImageCorners = [
      [0, 0],
      [10, 0],
      [10, 50],
      [0, 50],
    ]

    expect(cornerAt(narrow, [7, 1], 20)).toBe(1)
  })

  it('answers null for a point away from every corner, and for a radius of nothing off a corner', () => {
    expect(cornerAt(RECTANGLE, [50, 25], 8)).toBeNull()
    expect(cornerAt(RECTANGLE, [1, 0], 0)).toBeNull()
  })
})

describe('movedCorners', () => {
  it('carries the four corners by the same step', () => {
    expect(movedCorners(RECTANGLE, 5, -2)).toEqual([
      [5, -2],
      [105, -2],
      [105, 48],
      [5, 48],
    ])
  })

  it('leaves the original corners as they were', () => {
    movedCorners(RECTANGLE, 5, -2)

    expect(RECTANGLE[0]).toEqual([0, 0])
  })
})

describe('cornerMoved', () => {
  it('takes one corner where it is dragged, the others staying', () => {
    expect(cornerMoved(RECTANGLE, 2, [120, 60])).toEqual([
      [0, 0],
      [100, 0],
      [120, 60],
      [0, 50],
    ])
  })

  it('answers null for a corner dragged past the others, which would turn the image inside out', () => {
    expect(cornerMoved(RECTANGLE, 2, [-20, -20])).toBeNull()
    expect(cornerMoved(RECTANGLE, 0, [60, 60])).toBeNull()
  })

  it('answers null for a corner dragged onto a line with its neighbours', () => {
    expect(cornerMoved(RECTANGLE, 2, [200, 0])).toBeNull()
  })
})
