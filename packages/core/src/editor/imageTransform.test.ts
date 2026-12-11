import { describe, expect, it } from 'vitest'

import {
  angleBetween,
  centreOf,
  cornerAt,
  cornerMoved,
  edgeAt,
  edgeMiddle,
  movedCorners,
  proportionalCorners,
  rotatedCorners,
  scaledAbout,
  stretchedCorners,
} from './imageTransform'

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

describe('centreOf', () => {
  it('is the mean of the four corners', () => {
    expect(centreOf(RECTANGLE)).toEqual([50, 25])
  })
})

describe('proportionalCorners', () => {
  it('scales the box about the opposite corner, the dragged corner following the pointer along the diagonal', () => {
    const next = proportionalCorners(RECTANGLE, 2, [200, 100])

    expect(next[0]).toEqual([0, 0])
    expect(next[2]).toEqual([200, 100])
    expect(next[1]).toEqual([200, 0])
  })

  it('keeps the proportions whatever the pointer does off the diagonal', () => {
    const next = proportionalCorners(RECTANGLE, 2, [150, 10])
    const width = next[1][0] - next[0][0]
    const height = next[3][1] - next[0][1]

    expect(width / height).toBeCloseTo(2, 9)
  })

  it('scales from the corner opposite the one dragged, whichever it is', () => {
    const next = proportionalCorners(RECTANGLE, 0, [-100, -50])

    expect(next[2]).toEqual([100, 50])
    expect(next[0][0]).toBeCloseTo(-100, 9)
  })

  it('never shrinks the image to nothing, the pointer past the opposite corner', () => {
    const next = proportionalCorners(RECTANGLE, 2, [-300, -300])

    expect(next[1][0] - next[0][0]).toBeCloseTo(100 * 0.02, 9)
  })
})

describe('scaledAbout', () => {
  it('moves each corner along the line from the pivot by the factor', () => {
    expect(scaledAbout(RECTANGLE, [0, 0], 2)).toEqual([
      [0, 0],
      [200, 0],
      [200, 100],
      [0, 100],
    ])
  })
})

describe('rotatedCorners and angleBetween', () => {
  it('turns the corners a quarter about the centre, and back with the opposite angle', () => {
    const centre = centreOf(RECTANGLE)
    const turned = rotatedCorners(RECTANGLE, centre, Math.PI / 2)

    expect(turned[0][0]).toBeCloseTo(75, 9)
    expect(turned[0][1]).toBeCloseTo(-25, 9)
    const back = rotatedCorners(turned, centre, -Math.PI / 2)
    back.forEach((corner, index) => {
      expect(corner[0]).toBeCloseTo(RECTANGLE[index]?.[0] ?? Number.NaN, 9)
      expect(corner[1]).toBeCloseTo(RECTANGLE[index]?.[1] ?? Number.NaN, 9)
    })
  })

  it('measures the turn the pointer made about a centre', () => {
    expect(angleBetween([0, 0], [10, 0], [0, 10])).toBeCloseTo(Math.PI / 2, 9)
    expect(angleBetween([0, 0], [10, 0], [10, 0])).toBe(0)
  })
})

describe('the edges of the box', () => {
  it('has the middle of each side, top, right, bottom, left', () => {
    expect([0, 1, 2, 3].map((edge) => edgeMiddle(RECTANGLE, edge))).toEqual([
      [50, 0],
      [100, 25],
      [50, 50],
      [0, 25],
    ])
  })

  it('finds the edge a point is on by its middle, and none away from every middle', () => {
    expect(edgeAt(RECTANGLE, [52, 2], 8)).toBe(0)
    expect(edgeAt(RECTANGLE, [98, 27], 8)).toBe(1)
    expect(edgeAt(RECTANGLE, [20, 10], 8)).toBeNull()
  })
})

describe('stretchedCorners', () => {
  it('stretches the width alone from the right edge, the left edge staying', () => {
    const next = stretchedCorners(RECTANGLE, 1, [200, 25])

    expect(next).toEqual([
      [0, 0],
      [200, 0],
      [200, 50],
      [0, 50],
    ])
  })

  it('stretches the height alone from the top edge, the bottom edge staying', () => {
    const next = stretchedCorners(RECTANGLE, 0, [50, -50])

    expect(next[0]).toEqual([0, -50])
    expect(next[1]).toEqual([100, -50])
    expect(next[2]).toEqual([100, 50])
    expect(next[3]).toEqual([0, 50])
  })

  it('follows the pointer along the axis only, whatever it does across', () => {
    const next = stretchedCorners(RECTANGLE, 1, [150, 400])

    expect(next[1]).toEqual([150, 0])
    expect(next[2]).toEqual([150, 50])
  })

  it('never takes the image down to nothing, the pointer past the opposite edge', () => {
    const next = stretchedCorners(RECTANGLE, 1, [-500, 25])

    expect(next[1][0] - next[0][0]).toBeCloseTo(100 * 0.02, 9)
  })
})
