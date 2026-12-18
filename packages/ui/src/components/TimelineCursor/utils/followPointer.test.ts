import { describe, expect, it, vi } from 'vitest'

import { followPointer } from './followPointer'
import { placeCursor } from './placeCursor'

import type { CursorDragState } from './followPointer'

/**
 * A track 1000 px wide from the viewport's edge over 500–1500, so a pixel is a year from 500.
 * @param width - the track's width
 * @returns the context, its line and its choice's spy
 */
function setup(width = 1000) {
  const track = document.createElement('div')
  vi.spyOn(track, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, width, 34))
  const line = document.createElement('span')
  const onChoose = vi.fn()
  const drag: CursorDragState = { pointer: 1, date: 1100, chosen: 1100 }
  const context = {
    span: { start: 500, end: 1500 },
    mapYears: [500, 1100, 1200, 1300, 1400],
    onChoose,
    track,
    line,
    drag,
  }
  return { context, line, onChoose, drag }
}

// How to read these tests: a track 1000 px wide over 500–1500, so x px is the year 500 + x; the maps are 500, 1100 …
// 1400, and the drag starts with 1100 asked.
describe('followPointer', () => {
  describe('happy path', () => {
    // At 720 px (1220): the line at 72 %, the drag's date 1220, and 1200 asked — the map of 1220.
    it('lays the line under the pointer and asks the map of its date', () => {
      const { context, line, onChoose, drag } = setup()
      expect(followPointer(context, 720)).toBe(true)
      expect(line.style.left).toBe('72%')
      expect(drag).toEqual({ pointer: 1, date: 1220, chosen: 1200 })
      expect(onChoose).toHaveBeenCalledWith(1200)
    })
  })

  describe('variants', () => {
    // 1110 and 1190 are both 1100's years, the map already asked: nothing is asked.
    it('asks nothing while the pointer stays in the years of the map asked', () => {
      const { context, onChoose } = setup()
      followPointer(context, 610)
      followPointer(context, 690)
      expect(onChoose).not.toHaveBeenCalled()
    })
  })

  describe('managed errors', () => {
    // A track not laid out: no place read, the line untouched, nothing asked.
    it('reads no place on a track of no width, and moves nothing', () => {
      const { context, line, onChoose } = setup(0)
      expect(followPointer(context, 720)).toBe(false)
      expect(line.style.left).toBe('')
      expect(onChoose).not.toHaveBeenCalled()
    })
  })

  describe('unmanaged errors', () => {
    // A track not mounted yet: no place read.
    it('reads no place on a track not mounted', () => {
      const { context } = setup()
      expect(followPointer({ ...context, track: null }, 720)).toBe(false)
    })
  })

  describe('edge cases', () => {
    // The line not mounted yet: nothing to move, but the map of 1450 (1400) is still asked.
    it('lays nothing on a line not mounted, and still asks the map', () => {
      const { context, onChoose } = setup()
      expect(followPointer({ ...context, line: null }, 950)).toBe(true)
      expect(onChoose).toHaveBeenCalledWith(1400)
    })

    // The line is placed by its `left`, written by hand.
    it('places a line by hand at a point of the ruler', () => {
      const line = document.createElement('span')
      placeCursor(line, 0.25)
      expect(line.style.left).toBe('25%')
    })
  })
})
