import { describe, expect, it } from 'vitest'

import { HEARTBEAT_SECONDS, SETTLE_SECONDS, createRenderGate } from './renderGate'

// ATLAS-304, the dev, 2026-12-06: the fan blew on every machine — the map drawn at every refresh, still or not.

/** A frame at rest at a time. */
const still = (now: number) => ({ now, cameraMoved: false, animating: false })

describe('createRenderGate', () => {
  describe('happy path', () => {
    it('draws a moment from the start, then stops drawing a still map', () => {
      const gate = createRenderGate()
      expect(gate.shouldDraw(still(0))).toBe(true)
      expect(gate.shouldDraw(still(SETTLE_SECONDS / 2))).toBe(true)
      expect(gate.shouldDraw(still(SETTLE_SECONDS + 0.1))).toBe(false)
    })
  })

  describe('variants', () => {
    it('draws while the camera moves, and a moment after it stops — the fade of the level of detail', () => {
      const gate = createRenderGate()
      gate.shouldDraw(still(0))
      expect(gate.shouldDraw({ now: 10, cameraMoved: true, animating: false })).toBe(true)
      expect(gate.shouldDraw(still(10 + SETTLE_SECONDS - 0.1))).toBe(true)
      expect(gate.shouldDraw(still(10 + SETTLE_SECONDS + 0.1))).toBe(false)
    })

    it('draws at every frame while the map animates — the 3D icons close up', () => {
      const gate = createRenderGate()
      gate.shouldDraw(still(0))
      for (const now of [5, 5.016, 5.033])
        expect(gate.shouldDraw({ now, cameraMoved: false, animating: true })).toBe(true)
    })

    it('draws a moment after it is told of a change — a layer arrived, an input', () => {
      const gate = createRenderGate()
      gate.shouldDraw(still(0))
      gate.invalidate(20)
      expect(gate.shouldDraw(still(20.5))).toBe(true)
      expect(gate.shouldDraw(still(20 + SETTLE_SECONDS + 0.1))).toBe(false)
    })
  })

  // L3, L4: N/A — numbers and booleans, nothing to refuse.

  describe('edge cases', () => {
    // The net under a change nobody told the gate of: it shows within the heartbeat.
    it('draws one frame every heartbeat at rest, and only one', () => {
      const gate = createRenderGate()
      gate.shouldDraw(still(0))
      gate.shouldDraw(still(0.9))
      const at = 0.9 + HEARTBEAT_SECONDS
      expect(gate.shouldDraw(still(at - 0.1))).toBe(false)
      expect(gate.shouldDraw(still(at))).toBe(true)
      expect(gate.shouldDraw(still(at + 0.016))).toBe(false)
    })
  })
})
