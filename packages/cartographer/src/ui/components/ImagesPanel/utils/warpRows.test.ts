import { describe, expect, it } from 'vitest'

import { warpRows } from './warpRows'

describe('warpRows', () => {
  it('gives the arc its bend and its two distortions, each making the envelope with its own value changed', () => {
    const arc = { style: 'arc', axis: 'vertical', bend: 10, horizontal: 20, vertical: 30 } as const
    const rows = warpRows(arc)

    expect(rows.map((row) => [row.key, row.value])).toEqual([
      ['bend', 10],
      ['horizontal', 20],
      ['vertical', 30],
    ])
    expect(rows[1]?.next(-5)).toEqual({ ...arc, horizontal: -5 })
  })

  it('gives the cone its curvature and its central meridian', () => {
    const cone = { style: 'cone', curvature: 40, centre: -15 } as const
    const rows = warpRows(cone)

    expect(rows.map((row) => [row.key, row.value])).toEqual([
      ['curvature', 40],
      ['centre', -15],
    ])
    expect(rows[0]?.next(70)).toEqual({ ...cone, curvature: 70 })
  })

  it('leaves the original envelope as it was', () => {
    const arc = { style: 'arc', axis: 'horizontal', bend: 10, horizontal: 0, vertical: 0 } as const
    warpRows(arc)[0]?.next(99)

    expect(arc.bend).toBe(10)
  })
})
