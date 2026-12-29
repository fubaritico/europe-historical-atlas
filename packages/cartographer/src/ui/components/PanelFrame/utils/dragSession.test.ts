import { describe, expect, it } from 'vitest'

import { beginMove, cancelSession, followMove } from './dragSession'

const WINDOW = { width: 1200, height: 800 }

/**
 * A docked frame at (920, 100), 280 × 200, with a style of its own.
 * @returns the frame
 */
function frame(): HTMLElement {
  const element = document.createElement('div')
  element.style.flex = '1 1 200px'
  element.getBoundingClientRect = () => new DOMRect(920, 100, 280, 200)
  return element
}

/**
 * A move begun at (1000, 110), over an empty column.
 * @param moved - the frame
 * @returns the session
 */
const begun = (moved: HTMLElement) =>
  beginMove(moved, { clientX: 1000, clientY: 110 }, { dock: null, slots: [] })

describe('dragSession — a panel moved', () => {
  describe('happy path', () => {
    // Moved by its left and top, it was laid out and painted again at every step (2026-12-29).
    it('lays the frame over the window once, where it was, then slides it with the pointer', () => {
      const moved = frame()
      const session = begun(moved)
      followMove(session, moved, { clientX: 900, clientY: 150 }, null, WINDOW)
      followMove(session, moved, { clientX: 500, clientY: 310 }, null, WINDOW)
      expect([moved.style.position, moved.style.left, moved.style.top]).toEqual([
        'fixed',
        '920px',
        '100px',
      ])
      expect(moved.style.transform).toBe('translate(-500px, 200px)')
      expect(session.target).toEqual({
        kind: 'float',
        rect: { x: 420, y: 300, width: 280, height: 200 },
      })
    })
  })

  describe('variants', () => {
    it('does not move for a press that stays under the threshold', () => {
      const moved = frame()
      followMove(begun(moved), moved, { clientX: 1002, clientY: 111 }, null, WINDOW)
      expect(moved.style.transform).toBe('')
      expect(moved.dataset.dragging).toBeUndefined()
    })
  })

  // L3–L4: N/A — nothing is refused, nothing is read.

  describe('edge cases', () => {
    it('gives the frame its own style back at the end, the slide with it', () => {
      const moved = frame()
      const own = moved.style.cssText
      const session = begun(moved)
      followMove(session, moved, { clientX: 500, clientY: 310 }, null, WINDOW)
      cancelSession(session, moved, null)
      expect(moved.style.cssText).toBe(own)
    })
  })
})
