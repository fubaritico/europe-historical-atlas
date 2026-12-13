import { describe, expect, it } from 'vitest'

import { MAX_BAKE_SIDE, bakeFrame } from './imageBake'
import { imageMesh } from './imageMesh'

import type { ImageCorners } from './imageGeometry'
import type { ImageWarp } from './imageWarp'

const NATURAL = { width: 2000, height: 1000 }
const RECT: ImageCorners = [
  [100, 100],
  [500, 100],
  [500, 300],
  [100, 300],
]
const CONE: ImageWarp = { style: 'cone', curvature: 40 }

describe('bakeFrame', () => {
  it('has nothing to bake for a flat picture', () => {
    expect(bakeFrame({ natural: NATURAL, corners: RECT })).toBeNull()
  })

  it('covers the whole bent picture: its new corners enclose where the old picture lies', () => {
    const frame = bakeFrame({ natural: NATURAL, corners: RECT, warp: CONE })
    const mesh = imageMesh({ natural: NATURAL, corners: RECT, warp: CONE }, 8, 8)
    expect(frame).not.toBeNull()
    if (frame === null) return
    const xs = frame.corners.map(([x]) => x)
    const ys = frame.corners.map(([, y]) => y)
    for (const [x, y] of mesh.points) {
      expect(x).toBeGreaterThanOrEqual(Math.min(...xs) - 1e-6)
      expect(x).toBeLessThanOrEqual(Math.max(...xs) + 1e-6)
      expect(y).toBeGreaterThanOrEqual(Math.min(...ys) - 1e-6)
      expect(y).toBeLessThanOrEqual(Math.max(...ys) + 1e-6)
    }
  })

  it('puts the mesh inside the new file, touching its four sides', () => {
    const frame = bakeFrame({ natural: NATURAL, corners: RECT, warp: CONE })
    const points = frame?.mesh.points ?? []
    const xs = points.map(([x]) => x)
    const ys = points.map(([, y]) => y)
    expect(Math.min(...xs)).toBeCloseTo(0, 6)
    expect(Math.max(...xs)).toBeCloseTo(frame?.size.width ?? -1, 6)
    expect(Math.min(...ys)).toBeCloseTo(0, 6)
    expect(Math.max(...ys)).toBeCloseTo(frame?.size.height ?? -1, 6)
  })

  it('keeps the new file within the longest side allowed', () => {
    const frame = bakeFrame({ natural: { width: 20000, height: 10000 }, corners: RECT, warp: CONE })
    expect(Math.max(frame?.size.width ?? 0, frame?.size.height ?? 0)).toBeLessThanOrEqual(
      MAX_BAKE_SIDE
    )
  })
})
