import { afterEach, describe, expect, it, vi } from 'vitest'

import { POINTER_REST_MS, attachTerritoryPointer } from './territoryPointer'

import type { RestClock } from './territoryPointer'

/** A rest the tests wait, so a burst of moves can be told apart from a rest. */
const REST = 150

/**
 * A clock whose calls wait until a test lets time pass.
 * @returns the clock, and a way to let time pass
 */
function testClock(): { clock: RestClock; pass: (ms: number) => void } {
  let now = 0
  let next = 0
  const waiting = new Map<number, { at: number; run: () => void }>()
  return {
    clock: {
      set: (run, ms) => {
        next += 1
        waiting.set(next, { at: now + ms, run })
        return next
      },
      clear: (handle) => {
        waiting.delete(handle as number)
      },
    },
    pass: (ms) => {
      now += ms
      for (const [handle, { at, run }] of [...waiting]) {
        if (at <= now) {
          waiting.delete(handle)
          run()
        }
      }
    },
  }
}

/**
 * A pointer event at a place, buttons up unless said.
 * @param type - the event
 * @param clientX - the place's x
 * @param clientY - its y
 * @param buttons - the buttons held
 * @returns the event
 */
function pointer(type: string, clientX = 0, clientY = 0, buttons = 0): Event {
  return Object.assign(new Event(type), { clientX, clientY, buttons })
}

/**
 * The pointer attached to a canvas, its picks and its points recorded.
 * @returns the element, the spies, the clock
 */
function setup(): {
  element: HTMLCanvasElement
  pick: ReturnType<typeof vi.fn>
  point: ReturnType<typeof vi.fn>
  pass: (ms: number) => void
  detach: () => void
} {
  const element = document.createElement('canvas')
  const pick = vi.fn((x: number) => ({ u: x / 100, v: 0.5 }))
  const point = vi.fn()
  const { clock, pass } = testClock()
  const detach = attachTerritoryPointer({ element, pick, point, clock, restMs: REST })
  return { element, pick, point, pass, detach }
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('attachTerritoryPointer', () => {
  describe('happy path', () => {
    it('tells the point once the pointer has rested', () => {
      const { element, point, pass } = setup()
      element.dispatchEvent(pointer('pointermove', 30, 10))
      pass(REST)
      expect(point).toHaveBeenCalledWith({ u: 0.3, v: 0.5 })
    })
  })

  describe('variants', () => {
    it('tells nothing while the pointer keeps moving, then the last place it rests on', () => {
      const { element, pick, point, pass } = setup()
      element.dispatchEvent(pointer('pointermove', 10))
      pass(REST / 2)
      element.dispatchEvent(pointer('pointermove', 20))
      pass(REST / 2)
      element.dispatchEvent(pointer('pointermove', 30))
      expect(point).not.toHaveBeenCalled()
      pass(REST)
      expect(pick).toHaveBeenCalledOnce()
      expect(point).toHaveBeenCalledWith({ u: 0.3, v: 0.5 })
    })

    it('tells no point while the map is dragged', () => {
      const { element, pick, point, pass } = setup()
      element.dispatchEvent(pointer('pointermove', 30, 0, 1))
      pass(REST)
      expect(point).toHaveBeenCalledWith(null)
      expect(pick).not.toHaveBeenCalled()
    })

    it('tells no point when the pointer leaves, and drops the read waiting', () => {
      const { element, pick, point, pass } = setup()
      element.dispatchEvent(pointer('pointermove', 30))
      element.dispatchEvent(pointer('pointerleave'))
      pass(REST)
      expect(point).toHaveBeenCalledExactlyOnceWith(null)
      expect(pick).not.toHaveBeenCalled()
    })
  })

  describe('managed errors', () => {
    it('tells the point off the map as none', () => {
      const element = document.createElement('canvas')
      const point = vi.fn()
      const { clock, pass } = testClock()
      attachTerritoryPointer({ element, pick: () => null, point, clock, restMs: REST })
      element.dispatchEvent(pointer('pointermove', 30))
      pass(REST)
      expect(point).toHaveBeenCalledWith(null)
    })
  })

  // L4: N/A — no async work beyond the clock, which the tests drive.

  describe('edge cases', () => {
    it('reads the point at once by default, with no rest waited', () => {
      const element = document.createElement('canvas')
      const point = vi.fn()
      const { clock, pass } = testClock()
      attachTerritoryPointer({ element, pick: () => ({ u: 0.1, v: 0.2 }), point, clock })
      element.dispatchEvent(pointer('pointermove'))
      pass(0)
      expect(POINTER_REST_MS).toBe(0)
      expect(point).toHaveBeenCalledWith({ u: 0.1, v: 0.2 })
    })

    it('listens no more once detached, and drops the read waiting', () => {
      const { element, pick, point, pass, detach } = setup()
      element.dispatchEvent(pointer('pointermove', 30))
      detach()
      element.dispatchEvent(pointer('pointermove', 40))
      pass(REST)
      expect(pick).not.toHaveBeenCalled()
      expect(point).not.toHaveBeenCalled()
    })

    it('waits as long as it is told', () => {
      const element = document.createElement('canvas')
      const point = vi.fn()
      const { clock, pass } = testClock()
      attachTerritoryPointer({ element, pick: () => ({ u: 0, v: 0 }), point, clock, restMs: 400 })
      element.dispatchEvent(pointer('pointermove'))
      pass(REST)
      expect(point).not.toHaveBeenCalled()
      pass(400)
      expect(point).toHaveBeenCalledOnce()
    })
  })
})
