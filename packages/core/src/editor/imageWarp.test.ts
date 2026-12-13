import { describe, expect, it } from 'vitest'

import { isConvexQuad, isParallelogram } from './imageGeometry'
import { MESH_CELLS, imageMesh, isMeshable, meshOutline } from './imageMesh'
import { clampImageWarp, warpedBoxPoint } from './imageWarp'
import { imageIdAt, placeReferenceImage, withImageCorners, withImageWarp } from './referenceImage'

import type { ImageCorners } from './imageGeometry'
import type { ImageWarp } from './imageWarp'

const SIZE = { width: 200, height: 100 }
const RECTANGLE: ImageCorners = [
  [0, 0],
  [200, 0],
  [200, 100],
  [0, 100],
]

/**
 * A point checked to a few decimals — the maths are exact, the floats are not.
 * @param actual - the point
 * @param expected - what it should be
 */
function expectPoint(actual: readonly [number, number], expected: readonly [number, number]): void {
  expect(actual[0]).toBeCloseTo(expected[0], 9)
  expect(actual[1]).toBeCloseTo(expected[1], 9)
}

describe('warpedBoxPoint', () => {
  describe('happy path', () => {
    it('leaves a flat image where it is', () => {
      expectPoint(warpedBoxPoint(undefined, 0.3, 0.7, SIZE), [0.3, 0.7])
    })

    it('bends the box into a fan drawn from its base: the base keeps its corners, and its middle rises', () => {
      const arc: ImageWarp = {
        style: 'arc',
        axis: 'horizontal',
        bend: 100,
      }

      expectPoint(warpedBoxPoint(arc, 0, 1, SIZE), [0, 1])
      expectPoint(warpedBoxPoint(arc, 1, 1, SIZE), [1, 1])
      // A half circle on a base twice as wide as tall: its radius is the half width, so the middle rises by it.
      expectPoint(warpedBoxPoint(arc, 0.5, 1, SIZE), [0.5, 0])
    })

    it('runs the sides of the box on radii: they lean outwards as they climb', () => {
      const arc: ImageWarp = {
        style: 'arc',
        axis: 'horizontal',
        bend: 50,
      }
      const base = warpedBoxPoint(arc, 0, 1, SIZE)
      const top = warpedBoxPoint(arc, 0, 0, SIZE)

      expect(top[0]).toBeLessThan(base[0])
      // At 50 %, a quarter circle: the sides lean 45° from the vertical (the dev’s Illustrator, 11/12).
      expect((base[0] - top[0]) * (SIZE.width / SIZE.height)).toBeCloseTo(base[1] - top[1], 9)
    })

    it('flattens the parallels of a conic plate: arcs round the apex become one straight line', () => {
      // A cone of curvature 50 %: 1.5 × 0.5 = 0.75, the apex 1.333… box heights above the middle line.
      const cone: ImageWarp = { style: 'cone', curvature: 50 }
      const reach = 1 / 0.75
      const aspect = SIZE.width / SIZE.height
      for (const radius of [reach - 0.2, reach, reach + 0.2]) {
        const heights = [-0.3, 0, 0.3].map((angle) => {
          const u = 0.5 + (radius * Math.sin(angle)) / aspect
          const v = 0.5 - reach + radius * Math.cos(angle)
          return warpedBoxPoint(cone, u, v, SIZE)[1]
        })
        for (const y of heights) expect(y).toBeCloseTo(0.5 + (radius - reach), 9)
      }
    })

    it('straightens the meridians of a conic plate: lines through the apex become vertical', () => {
      const cone: ImageWarp = { style: 'cone', curvature: 50 }
      const reach = 1 / 0.75
      const aspect = SIZE.width / SIZE.height
      const angle = 0.25
      const xs = [reach - 0.3, reach, reach + 0.3].map((radius) => {
        const u = 0.5 + (radius * Math.sin(angle)) / aspect
        const v = 0.5 - reach + radius * Math.cos(angle)
        return warpedBoxPoint(cone, u, v, SIZE)[0]
      })
      for (const x of xs) expect(x).toBeCloseTo(0.5 + (angle * reach) / aspect, 9)
    })
  })

  describe('variants', () => {
    it('fans the other way for a negative bend, drawn from the top edge', () => {
      const arc: ImageWarp = {
        style: 'arc',
        axis: 'horizontal',
        bend: -100,
      }

      expectPoint(warpedBoxPoint(arc, 0, 0, SIZE), [0, 0])
      expectPoint(warpedBoxPoint(arc, 1, 0, SIZE), [1, 0])
      expectPoint(warpedBoxPoint(arc, 0.5, 0, SIZE), [0.5, 1])
    })

    it('bends down the height for a vertical axis, the left edge drawn from its corners', () => {
      const arc: ImageWarp = {
        style: 'arc',
        axis: 'vertical',
        bend: 100,
      }

      expectPoint(warpedBoxPoint(arc, 1, 0, SIZE), [1, 0])
      expectPoint(warpedBoxPoint(arc, 1, 1, SIZE), [1, 1])
      expectPoint(warpedBoxPoint(arc, 1, 0.5, SIZE), [0.75, 0.5])
    })

    it('unrolls the other way for a negative curvature, the apex below the box', () => {
      const cone: ImageWarp = { style: 'cone', curvature: -50 }
      const reach = 1 / 0.75
      const aspect = SIZE.width / SIZE.height
      const heights = [-0.3, 0, 0.3].map((angle) => {
        const u = 0.5 + (reach * Math.sin(angle)) / aspect
        const v = 0.5 + reach - reach * Math.cos(angle)
        return warpedBoxPoint(cone, u, v, SIZE)[1]
      })
      for (const y of heights) expect(y).toBeCloseTo(0.5, 9)
    })

    it('keeps the middle of the box fixed, whatever the cone', () => {
      for (const curvature of [-100, -30, 30, 100]) {
        expectPoint(warpedBoxPoint({ style: 'cone', curvature }, 0.5, 0.5, SIZE), [0.5, 0.5])
      }
    })
  })

  describe('edge cases', () => {
    it('is the identity for an arc of no bend and a cone of no curvature', () => {
      expectPoint(
        warpedBoxPoint({ style: 'arc', axis: 'horizontal', bend: 0 }, 0.2, 0.9, SIZE),
        [0.2, 0.9]
      )
      expectPoint(warpedBoxPoint({ style: 'cone', curvature: 0 }, 0.2, 0.9, SIZE), [0.2, 0.9])
    })
  })
})

/**
 * A stretch.
 * @param amount - how much
 * @param start - where it starts
 * @returns the stretch
 */
function stretch(amount: number, start: number) {
  return { amount, start }
}

describe('the progressive stretch', () => {
  const FLAT_SIZE = { width: 200, height: 100 }
  const rowAt = (v: number, amount: number, start: number) =>
    warpedBoxPoint(undefined, 0.5, v, FLAT_SIZE, stretch(amount, start))[1]

  it('leaves the picture as it was at no stretch, and below the row it starts at', () => {
    expect(rowAt(0.3, 0, 0)).toBeCloseTo(0.3, 9)
    // Starting 40 % up from the bottom: the rows under that line, at 0.6 and below, are untouched.
    expect(rowAt(0.8, 60, 40)).toBeCloseTo(0.8, 9)
    expect(rowAt(0.6, 60, 40)).toBeCloseTo(0.6, 9)
  })

  it('does not stretch at all when it starts at the top: 100 is no transformation', () => {
    expect(rowAt(0.2, 80, 100)).toBeCloseTo(0.2, 9)
  })

  it('starts from the bottom at 0, spreading the rows wider the higher they are (the Mercator law)', () => {
    const gaps = [0.8, 0.6, 0.4, 0.2].map((v) => rowAt(v - 0.2, 60, 0) - rowAt(v, 60, 0))
    // Each gap, going up, is wider than the one below it — and wider than the 0.2 they were.
    for (let i = 1; i < gaps.length; i += 1) expect(gaps[i]).toBeLessThan(gaps[i - 1] ?? 0)
    expect(gaps[0]).toBeLessThan(0)
    expect(Math.abs(gaps[3] ?? 0)).toBeGreaterThan(0.2)
  })

  it('is continuous with no stretch: a stretch of 1 % is a tiny change', () => {
    for (const v of [0, 0.3, 0.8, 1]) {
      expect(Math.abs(rowAt(v, 1, 0) - v)).toBeLessThan(0.01)
    }
  })

  it('acts on the bent picture, so a bend and a stretch are independent', () => {
    const cone: ImageWarp = { style: 'cone', curvature: 40 }
    const bent = warpedBoxPoint(cone, 0.5, 0.3, FLAT_SIZE)
    const both = warpedBoxPoint(cone, 0.5, 0.3, FLAT_SIZE, stretch(50, 0))
    // The column is the cone's, the row is the bent picture's row, stretched.
    expect(both[0]).toBeCloseTo(bent[0], 9)
    expect(both[1]).toBeCloseTo(rowAt(bent[1], 50, 0), 9)
  })
})

describe('clampImageWarp', () => {
  describe('happy path', () => {
    it('brings every value into −100…100', () => {
      expect(
        clampImageWarp({
          style: 'arc',
          axis: 'horizontal',
          bend: 250,
        })
      ).toEqual({
        style: 'arc',
        axis: 'horizontal',
        bend: 100,
      })
      expect(clampImageWarp({ style: 'cone', curvature: -400 })).toEqual({
        style: 'cone',
        curvature: -100,
      })
    })
  })

  describe('managed errors', () => {
    it('answers null for a value that is not a number, for the caller to say', () => {
      expect(
        clampImageWarp({
          style: 'arc',
          axis: 'horizontal',
          bend: Number.NaN,
        })
      ).toBeNull()
      expect(clampImageWarp({ style: 'cone', curvature: Number.POSITIVE_INFINITY })).toBeNull()
    })
  })
})

describe('the four corners', () => {
  const TRAPEZE: ImageCorners = [
    [40, 0],
    [160, 0],
    [200, 100],
    [0, 100],
  ]

  describe('happy path', () => {
    it('recognises a convex quadrilateral, and nothing that folds or crosses', () => {
      expect(isConvexQuad(RECTANGLE)).toBe(true)
      expect(isConvexQuad(TRAPEZE)).toBe(true)
      expect(
        isConvexQuad([
          [0, 0],
          [100, 0],
          [0, 100],
          [100, 100],
        ])
      ).toBe(false)
      expect(
        isConvexQuad([
          [0, 0],
          [100, 0],
          [20, 20],
          [0, 100],
        ])
      ).toBe(false)
    })

    it('tells a parallelogram, which one affine map paints, from a trapezium', () => {
      expect(isParallelogram(RECTANGLE)).toBe(true)
      expect(
        isParallelogram([
          [10, 0],
          [210, 0],
          [200, 100],
          [0, 100],
        ])
      ).toBe(true)
      expect(isParallelogram(TRAPEZE)).toBe(false)
    })
  })

  describe('edge cases', () => {
    it('refuses four corners on one line, which turn nothing into a picture', () => {
      expect(
        isConvexQuad([
          [0, 0],
          [10, 0],
          [20, 0],
          [30, 0],
        ])
      ).toBe(false)
    })
  })
})

describe('imageMesh', () => {
  const flat = { natural: SIZE, corners: RECTANGLE }

  describe('happy path', () => {
    it('lays a flat rectangular image on a regular grid, its nodes on its file’s own proportions', () => {
      const mesh = imageMesh(flat, 4, 2)

      expect(mesh.points).toHaveLength(15)
      expectPoint(mesh.points[0] ?? [0, 0], [0, 0])
      expectPoint(mesh.points[2] ?? [0, 0], [100, 0])
      expectPoint(mesh.points[7] ?? [0, 0], [100, 50])
      expectPoint(mesh.points[14] ?? [0, 0], [200, 100])
    })

    it('carries the four nodes at the box’s corners exactly onto the four corners, in perspective', () => {
      const trapeze: ImageCorners = [
        [40, 0],
        [160, 0],
        [200, 100],
        [0, 100],
      ]
      const mesh = imageMesh({ natural: SIZE, corners: trapeze }, 3, 3)

      expectPoint(mesh.points[0] ?? [0, 0], [40, 0])
      expectPoint(mesh.points[3] ?? [0, 0], [160, 0])
      expectPoint(mesh.points[15] ?? [0, 0], [200, 100])
      expectPoint(mesh.points[12] ?? [0, 0], [0, 100])
    })
  })

  describe('variants', () => {
    it('makes a perspective, not a bilinear blend: the middle of a trapezium is nearer its short edge', () => {
      const trapeze: ImageCorners = [
        [40, 0],
        [160, 0],
        [200, 100],
        [0, 100],
      ]
      const middle = imageMesh({ natural: SIZE, corners: trapeze }, 2, 2).points[4] ?? [0, 0]

      expect(middle[0]).toBeCloseTo(100, 9)
      expect(middle[1]).toBeLessThan(50)
    })

    it('bends the grid with the envelope', () => {
      const mesh = imageMesh(
        {
          ...flat,
          warp: { style: 'arc', axis: 'horizontal', bend: 100 },
        },
        2,
        2
      )

      // The half circle's far edge: a whole box height above the base's middle, the radius being the half width.
      expectPoint(mesh.points[1] ?? [0, 0], [100, -100])
      // The far corner swings out to the side of the fan: half a circle puts it level with the base.
      expectPoint(mesh.points[0] ?? [0, 0], [-100, 100])
    })
  })

  describe('managed errors', () => {
    it('refuses corners that fold, rather than turn the picture inside out', () => {
      expect(() =>
        imageMesh(
          {
            natural: SIZE,
            corners: [
              [0, 0],
              [100, 0],
              [0, 100],
              [100, 100],
            ],
          },
          2,
          2
        )
      ).toThrow(/convex/)
    })

    it('refuses cells that are not positive whole numbers', () => {
      expect(() => imageMesh(flat, 0, 2)).toThrow(/cells/)
      expect(() => imageMesh(flat, 2.5, 2)).toThrow(/cells/)
    })
  })
})

describe('withImageWarp', () => {
  const image = placeReferenceImage('a', 'a.png', SIZE, [50, 50], 1)
  const arc: ImageWarp = { style: 'arc', axis: 'horizontal', bend: 30 }

  describe('happy path', () => {
    it('gives one image its envelope, the others as they were', () => {
      const other = placeReferenceImage('b', 'b.png', SIZE, [0, 0], 1)
      const next = withImageWarp([image, other], 'a', arc)

      expect(next?.[0]?.warp).toEqual(arc)
      expect(next?.[1]).toBe(other)
    })

    it('flattens an image with null, and leaves no empty key behind', () => {
      const bent = withImageWarp([image], 'a', arc) ?? []
      const flat = withImageWarp(bent, 'a', null)

      expect(flat?.[0]).toEqual(image)
      expect('warp' in (flat?.[0] ?? {})).toBe(false)
    })
  })

  describe('managed errors', () => {
    it('answers null for an unknown id and for a value that is not a number', () => {
      expect(withImageWarp([image], 'zz', arc)).toBeNull()
      expect(withImageWarp([image], 'a', { ...arc, bend: Number.NaN })).toBeNull()
    })
  })
})

describe('withImageCorners', () => {
  const image = placeReferenceImage('a', 'a.png', SIZE, [50, 50], 1)
  const skewed: ImageCorners = [
    [10, 0],
    [190, 0],
    [200, 100],
    [0, 100],
  ]

  it('moves one image’s corners, the others kept as they are', () => {
    const other = placeReferenceImage('b', 'b.png', SIZE, [0, 0], 1)
    const next = withImageCorners([image, other], 'a', skewed)

    expect(next?.[0]?.corners).toEqual(skewed)
    expect(next?.[1]).toBe(other)
  })

  it('answers null for an unknown id and for corners that fold', () => {
    expect(withImageCorners([image], 'zz', skewed)).toBeNull()
    expect(
      withImageCorners([image], 'a', [
        [0, 0],
        [100, 0],
        [0, 100],
        [100, 100],
      ])
    ).toBeNull()
  })
})

describe('what the corners can carry', () => {
  const natural = { width: 200, height: 100 }
  const narrowTop: ImageCorners = [
    [80, 0],
    [120, 0],
    [200, 100],
    [0, 100],
  ]
  const farFan: ImageWarp = {
    style: 'arc',
    axis: 'horizontal',
    bend: -100,
  }

  it('can mesh a rectangle, and a trapezium with no envelope or one that fans the right way', () => {
    expect(isMeshable({ natural, corners: RECTANGLE })).toBe(true)
    expect(isMeshable({ natural, corners: narrowTop })).toBe(true)
    expect(isMeshable({ natural, corners: narrowTop, warp: { ...farFan, bend: 100 } })).toBe(true)
  })

  it('refuses what the painter and the hit test could not mesh, on an arc whose divisor vanishes between coarse nodes', () => {
    // Found by the review of 2026-12-13: a 4 × 4 gate passed it, and the 16 × 16 mesh of the painter threw.
    const lopsided = {
      natural: { width: 200, height: 100 },
      corners: [
        [-78.91213417053223, 7.333293557167053],
        [136.39514684677124, 29.426777958869934],
        [268.84397983551025, 54.959187507629395],
        [7.483620643615723, 88.02769184112549],
      ],
      warp: { style: 'arc', axis: 'horizontal', bend: -58 },
    } as const
    expect(() => imageMesh(lopsided, MESH_CELLS, MESH_CELLS)).toThrow()
    expect(isMeshable(lopsided)).toBe(false)
  })

  it('cannot mesh a narrow trapezium under a half fan the other way, which perspective carries to infinity', () => {
    expect(isMeshable({ natural, corners: narrowTop, warp: farFan })).toBe(false)
    expect(
      isMeshable({
        natural,
        corners: [
          [0, 0],
          [100, 0],
          [0, 100],
          [100, 100],
        ],
      })
    ).toBe(false)
  })

  it('has the store refuse that envelope, and leave the image as it was', () => {
    const image = {
      ...placeReferenceImage('a', 'a.png', natural, [100, 50], 1),
      corners: narrowTop,
    }

    expect(withImageWarp([image], 'a', farFan)).toBeNull()
    expect(withImageWarp([image], 'a', { ...farFan, bend: 30 })).not.toBeNull()
  })
})

describe('meshOutline', () => {
  it('goes round the border of a mesh once, clockwise from the top-left', () => {
    const mesh = {
      columns: 2,
      rows: 2,
      points: [
        [0, 0],
        [1, 0],
        [2, 0],
        [0, 1],
        [1, 1],
        [2, 1],
        [0, 2],
        [1, 2],
        [2, 2],
      ] as const,
    }

    expect(meshOutline(mesh)).toEqual([
      [0, 0],
      [1, 0],
      [2, 0],
      [2, 1],
      [2, 2],
      [1, 2],
      [0, 2],
      [0, 1],
    ])
  })

  it('says so when the mesh has fewer points than its cells need', () => {
    expect(() => meshOutline({ columns: 2, rows: 2, points: [[0, 0]] })).toThrow(/fewer points/)
  })
})

describe('imageIdAt on a bent image', () => {
  const flat = placeReferenceImage('a', 'a.png', { width: 200, height: 100 }, [100, 50], 1)
  const fan = {
    ...flat,
    warp: { style: 'arc', axis: 'horizontal', bend: 100 },
  } as const

  it('selects a bent image by the picture, not by its box: a point in the fan above the box', () => {
    expect(imageIdAt([flat], [100, -50])).toBeNull()
    expect(imageIdAt([fan], [100, -50])).toBe('a')
  })

  it('does not select the hollow under the fan, inside the box but off the picture', () => {
    expect(imageIdAt([flat], [100, 50])).toBe('a')
    expect(imageIdAt([fan], [100, 50])).toBeNull()
  })
})
