import { Matrix4, Vector3 } from 'three'
import { describe, expect, it } from 'vitest'

import { PANEL, headLift, panelPlacement } from './bannerModel'

import type { PanelGrowth } from './bannerModel'

/** How far the gold frame stands out around the panel, as the model builds it. */
const FRAME = 0.035

/** A panel at its own size. */
const OWN: PanelGrowth = { tall: 1, wide: 1 }

/**
 * Where a point of the frame, as built about the panel's middle, lands once the panel has grown.
 * @param growth - how the panel has grown
 * @param point - the point, from the panel's middle
 * @returns where it lands on the banner
 */
function landed(growth: PanelGrowth, point: [number, number, number]): Vector3 {
  return new Vector3(...point).applyMatrix4(panelPlacement(growth, 'frame', new Matrix4()))
}

/** The foot and the top of the frame, as built. */
const FOOT = -PANEL.height / 2 - FRAME
const TOP = PANEL.height / 2 + FRAME

describe('panelPlacement', () => {
  describe('happy path', () => {
    it('stands the panel at its middle, at its size, when it does not grow', () => {
      expect(landed(OWN, [0, 0, 0]).y).toBeCloseTo(PANEL.middle)
    })
  })

  describe('variants', () => {
    // The dev, 2026-12-01: first pass, taller only — « le panneau ne prend pas de largeur supplémentaire ».
    it('grows the panel taller from its foot, its width kept', () => {
      const taller: PanelGrowth = { tall: 2, wide: 1 }
      expect(landed(taller, [0, FOOT, 0]).y).toBeCloseTo(landed(OWN, [0, FOOT, 0]).y)
      expect(landed(taller, [1, 0, 0]).x).toBeCloseTo(1)
      // The face twice as tall, the frame's thickness kept round it.
      expect(landed(taller, [0, TOP, 0]).y - landed(taller, [0, FOOT, 0]).y).toBeCloseTo(
        2 * PANEL.height + 2 * FRAME
      )
    })

    // Second pass, for a word too wide: the whole panel with its proportions (« Lotharingia »).
    it('grows the whole panel with its proportions for a word too wide, from its foot', () => {
      const wider: PanelGrowth = { tall: 1, wide: 1.5 }
      const scale = new Vector3().setFromMatrixScale(panelPlacement(wider, 'frame', new Matrix4()))
      expect(scale.x).toBeCloseTo(1.5)
      expect(scale.y).toBeCloseTo(1.5)
      expect(landed(wider, [0, FOOT, 0]).y).toBeCloseTo(landed(OWN, [0, FOOT, 0]).y)
    })
  })

  // L3, L4: N/A — arithmetic on a growth the name board computes, never under 1.
})

describe('headLift', () => {
  it('lifts the head as much as the panel’s top rises, and not at all when it does not grow', () => {
    expect(headLift(OWN)).toBeCloseTo(0)
    for (const growth of [
      { tall: 1.6, wide: 1 },
      { tall: 1, wide: 1.4 },
      { tall: 1.6, wide: 1.4 },
    ])
      expect(headLift(growth)).toBeCloseTo(
        landed(growth, [0, TOP, 0]).y - landed(OWN, [0, TOP, 0]).y
      )
  })
})
