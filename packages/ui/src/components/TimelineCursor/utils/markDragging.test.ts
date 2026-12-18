import { describe, expect, it } from 'vitest'

import { markDragging } from './markDragging'

describe('markDragging', () => {
  describe('happy path', () => {
    // Dragged, the line carries the mark the stylesheet reads to drop its glide.
    it('marks the line while dragged', () => {
      const line = document.createElement('span')
      markDragging(line, true)
      expect(line.dataset.dragging).toBe('')
    })
  })

  describe('variants', () => {
    // Let go, the mark goes: the line glides again.
    it('takes the mark off once let go', () => {
      const line = document.createElement('span')
      markDragging(line, true)
      markDragging(line, false)
      expect(line.dataset.dragging).toBeUndefined()
    })
  })

  describe('managed errors', () => {
    // L3: N/A — nothing is refused.
    it('does nothing to a line that is not mounted', () => {
      expect(() => {
        markDragging(null, true)
      }).not.toThrow()
    })
  })

  describe('unmanaged errors', () => {
    // L4: N/A — no input but an element and a flag, no async work.
    it('takes off a mark that was never there without a fault', () => {
      const line = document.createElement('span')
      markDragging(line, false)
      expect(line.dataset.dragging).toBeUndefined()
    })
  })

  describe('edge cases', () => {
    // Marked twice, it is still one mark, gone at the first let go.
    it('keeps one mark for two presses', () => {
      const line = document.createElement('span')
      markDragging(line, true)
      markDragging(line, true)
      markDragging(line, false)
      expect(line.dataset.dragging).toBeUndefined()
    })
  })
})
