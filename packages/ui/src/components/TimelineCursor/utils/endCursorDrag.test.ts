import { describe, expect, it } from 'vitest'

import { endCursorDrag } from './endCursorDrag'

const SPAN = { start: 500, end: 1500 }
const MAPS = [1100, 1200, 1300]

/** A line, and a drag held by pointer 1 on a date. */
function dragged(date: number) {
  const line = document.createElement('span')
  line.dataset.dragging = ''
  line.style.left = '0%'
  return { line, drag: { pointer: 1, date, chosen: 1200 } }
}

describe('endCursorDrag', () => {
  describe('happy path', () => {
    it('lets the pointer go and rests on the date it was left on, which shows the map named', () => {
      const { line, drag } = dragged(1250)
      const rest = endCursorDrag({ drag, mapYears: MAPS, year: 1200, span: SPAN, line })
      expect([rest, drag.pointer, line.dataset.dragging, line.style.left]).toEqual([
        { date: 1250, year: 1200 },
        null,
        undefined,
        '0%',
      ])
    })
  })

  describe('variants', () => {
    it('gives the cursor back to the map named when its date shows another', () => {
      const { line, drag } = dragged(1050)
      expect([
        endCursorDrag({ drag, mapYears: MAPS, year: 1200, span: SPAN, line }),
        line.style.left,
      ]).toEqual([null, '70%'])
    })
  })

  // L3: N/A — nothing is refused. L4: N/A — no async, no lookup that may fail.

  describe('edge cases', () => {
    it('ends a drag whose line is not mounted', () => {
      const { drag } = dragged(1250)
      expect(endCursorDrag({ drag, mapYears: MAPS, year: 1200, span: SPAN, line: null })).toEqual({
        date: 1250,
        year: 1200,
      })
    })
  })
})
