import { describe, expect, it } from 'vitest'

import { grownTriangle, meshTriangles, triangleAffine, visibleBox } from './meshTriangles'

import type { ScreenMesh, Triangle } from './meshTriangles'

/**
 * Apply `setTransform`'s six numbers to a point.
 * @param affine - the six numbers
 * @param point - the point
 * @returns the point carried
 */
function apply(
  affine: readonly [number, number, number, number, number, number],
  point: readonly [number, number]
): [number, number] {
  const [a, b, c, d, e, f] = affine
  return [a * point[0] + c * point[1] + e, b * point[0] + d * point[1] + f]
}

describe('triangleAffine', () => {
  describe('happy path', () => {
    it('carries each corner of a triangle onto the corner of the other', () => {
      const source: Triangle = [
        [0, 0],
        [10, 0],
        [0, 20],
      ]
      const target: Triangle = [
        [5, 5],
        [25, 8],
        [-3, 30],
      ]
      const affine = triangleAffine(source, target)

      expect(affine).not.toBeNull()
      source.forEach((corner, index) => {
        const carried = apply(affine ?? [1, 0, 0, 1, 0, 0], corner)
        expect(carried[0]).toBeCloseTo(target[index]?.[0] ?? Number.NaN, 9)
        expect(carried[1]).toBeCloseTo(target[index]?.[1] ?? Number.NaN, 9)
      })
    })
  })

  describe('variants', () => {
    it('is the identity for a triangle carried onto itself', () => {
      const triangle: Triangle = [
        [3, 4],
        [13, 4],
        [3, 24],
      ]

      expect(triangleAffine(triangle, triangle)).toEqual([1, 0, 0, 1, 0, 0])
    })
  })

  describe('edge cases', () => {
    it('answers null for a triangle with no area, which has nothing to carry', () => {
      expect(
        triangleAffine(
          [
            [0, 0],
            [1, 1],
            [2, 2],
          ],
          [
            [0, 0],
            [1, 0],
            [0, 1],
          ]
        )
      ).toBeNull()
    })
  })
})

describe('grownTriangle', () => {
  it('moves every corner away from the centre by the given distance, the centre staying', () => {
    const triangle: Triangle = [
      [0, 0],
      [6, 0],
      [0, 6],
    ]
    const grown = grownTriangle(triangle, 1)
    const centre = [2, 2] as const

    for (const [index, corner] of triangle.entries()) {
      const before = Math.hypot(corner[0] - centre[0], corner[1] - centre[1])
      const after = Math.hypot(
        (grown[index]?.[0] ?? 0) - centre[0],
        (grown[index]?.[1] ?? 0) - centre[1]
      )
      expect(after - before).toBeCloseTo(1, 9)
    }
  })

  it('leaves a triangle of one point where it is', () => {
    expect(
      grownTriangle(
        [
          [1, 1],
          [1, 1],
          [1, 1],
        ],
        2
      )
    ).toEqual([
      [1, 1],
      [1, 1],
      [1, 1],
    ])
  })
})

describe('meshTriangles', () => {
  const mesh: ScreenMesh = {
    columns: 2,
    rows: 1,
    points: [
      [0, 0],
      [10, 0],
      [20, 0],
      [0, 5],
      [10, 5],
      [20, 5],
    ],
  }

  it('cuts every cell in two triangles that tile the file and the screen alike', () => {
    const pairs = meshTriangles(mesh, { width: 100, height: 50 })

    expect(pairs).toHaveLength(4)
    expect(pairs[0]).toEqual({
      source: [
        [0, 0],
        [50, 0],
        [0, 50],
      ],
      target: [
        [0, 0],
        [10, 0],
        [0, 5],
      ],
    })
    expect(pairs[1]?.target).toEqual([
      [10, 0],
      [10, 5],
      [0, 5],
    ])
  })

  it('has every triangle carry its file corners onto its screen corners', () => {
    for (const { source, target } of meshTriangles(mesh, { width: 100, height: 50 })) {
      const affine = triangleAffine(source, target)
      source.forEach((corner, index) => {
        const carried = apply(affine ?? [1, 0, 0, 1, 0, 0], corner)
        expect(carried[0]).toBeCloseTo(target[index]?.[0] ?? Number.NaN, 9)
        expect(carried[1]).toBeCloseTo(target[index]?.[1] ?? Number.NaN, 9)
      })
    }
  })
})

describe('visibleBox', () => {
  const mesh: ScreenMesh = {
    columns: 1,
    rows: 1,
    points: [
      [-30, 10.5],
      [120.2, 10.5],
      [-30, 80],
      [120.2, 80],
    ],
  }

  it('cuts the mesh’s box to the view, in whole pixels', () => {
    expect(visibleBox(mesh, { width: 100, height: 60 })).toEqual({
      x: 0,
      y: 10,
      width: 100,
      height: 50,
    })
  })

  it('answers null for a mesh wholly out of view', () => {
    expect(visibleBox(mesh, { width: 100, height: 5 })).toBeNull()
  })
})
