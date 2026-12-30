import { describe, expect, it } from 'vitest'

import { strokeWeight } from '@europe-historical-atlas/core/data/borderHands'

import {
  buildBorderStrokes,
  frontierStrokes,
  groupSegmentsByPattern,
  patternStrokes,
  withInk,
} from './borderStrokes'
import { closenessFactor } from './composedLineLayer'
import { STYLE } from './testing/borderFixtures'

describe('groupSegmentsByPattern', () => {
  const line = [
    { u: 0, v: 0 },
    { u: 1, v: 0 },
  ]
  const between = [
    { pair: [0, 1] as const, lines: [line] },
    { pair: [1, 2] as const, lines: [line] },
  ]

  describe('happy path', () => {
    it('puts every pair drawn the same way into one bucket', () => {
      const grouped = groupSegmentsByPattern(between, () => 'solid', 0.001)
      expect(grouped.size).toBe(1)
      expect(grouped.get('solid')).toHaveLength(2)
    })
  })

  describe('variants', () => {
    it('keeps patterns apart, since each is its own draw call', () => {
      const grouped = groupSegmentsByPattern(
        between,
        (p) => (p[0] === 0 ? 'dashed' : 'solid'),
        0.001
      )
      expect([...grouped.keys()].sort()).toEqual(['dashed', 'solid'])
    })

    it('doubles the geometry of a doubled border, shifting each half either way', () => {
      const grouped = groupSegmentsByPattern(between, () => 'double', 0.001)
      expect(grouped.get('double')).toHaveLength(4)
    })
  })

  describe('managed errors', () => {
    it('returns nothing for a year with no shared borders', () => {
      expect(groupSegmentsByPattern([], () => 'solid', 0.001).size).toBe(0)
    })
  })

  describe('unmanaged errors', () => {
    it('drops a chain too short to make a segment rather than emitting a degenerate one', () => {
      const grouped = groupSegmentsByPattern(
        [{ pair: [0, 1] as const, lines: [[{ u: 0, v: 0 }]] }],
        () => 'solid',
        0.001
      )
      expect(grouped.get('solid')).toHaveLength(0)
    })
  })

  describe('edge cases', () => {
    it('leaves a doubled border on its true line at zero gap', () => {
      const grouped = groupSegmentsByPattern(between, () => 'double', 0)
      expect(grouped.get('double')?.[0]?.[0]).toEqual({ u: 0, v: 0 })
    })
  })
})

describe('patternStrokes', () => {
  const segments = [
    [
      { u: 0, v: 0 },
      { u: 1, v: 0 },
    ],
  ] as unknown as Parameters<typeof patternStrokes>[1]

  describe('happy path', () => {
    it('dresses a plain border as a parchment line afar, and an edging with a core inside it close up', () => {
      expect(patternStrokes('solid', segments, STYLE).map((s) => s.role)).toEqual([
        'far',
        'edge',
        'inlay',
      ])
    })
  })

  describe('variants', () => {
    it('leaves a patterned border as one dark stroke, its meaning being its shape', () => {
      expect(patternStrokes('dashed', segments, STYLE).map((s) => s.role)).toEqual(['pattern'])
    })

    // ATLAS-597, the dev, 2026-11-29: a continuous line, thinner than the countries' borders, barely there.
    it('draws a border between vassals as one continuous stroke of its own, whatever its pattern', () => {
      for (const pattern of ['solid', 'dashed', 'double'] as const) {
        const strokes = patternStrokes(pattern, segments, STYLE, true)
        expect(strokes).toHaveLength(1)
        expect(strokes[0]).toMatchObject({
          role: 'vassal',
          color: STYLE.vassalColor,
          width: STYLE.vassalWidth,
          opacity: STYLE.vassalOpacity,
        })
        expect(strokes[0]?.dashed ?? false).toBe(false)
      }
    })

    it('draws the parchment afar thinner than the brown edge close up', () => {
      const [far, edge] = patternStrokes('solid', segments, STYLE)
      expect([far?.color, edge?.color]).toEqual([STYLE.parchmentColor, STYLE.edgeColor])
      expect(far?.width).toBeLessThan(edge?.width ?? 0)
    })

    it('marks a dashed pattern dashed and a doubled one not', () => {
      expect(patternStrokes('dashed', segments, STYLE)[0]?.dashed).toBe(true)
      expect(patternStrokes('double', segments, STYLE)[0]?.dashed).toBe(false)
    })
  })

  describe('managed errors', () => {
    it('skips an inlay that would cover the edging it sits inside', () => {
      const wide = { ...STYLE, coreWidth: 3, edgeWidth: 3 }
      expect(patternStrokes('solid', segments, wide).map((s) => s.role)).toEqual(['far', 'edge'])
    })
  })

  describe('unmanaged errors', () => {
    it('still emits its passes for an empty set, the caller deciding what is worth drawing', () => {
      expect(patternStrokes('solid', [], STYLE)).toHaveLength(3)
    })
  })

  describe('edge cases', () => {
    it('draws the edging first, so the core lands on top of it', () => {
      const [, edge, inlay] = patternStrokes('solid', segments, STYLE)
      expect(edge?.width).toBeGreaterThan(inlay?.width ?? 0)
    })
  })
})

describe('frontierStrokes', () => {
  // A run heading east, north up: its territory on the left, the north; the unclaimed ground south, on its right.
  const east = [
    [
      { u: 0, v: 0.5 },
      { u: 1, v: 0.5 },
    ],
  ]

  describe('happy path', () => {
    // The dev, 2026-10-29: « dézoomé couleur parchemin, un peu plus fin, zoomé un trait marron et un trait couleur
    // parchemin côté non revendiqué ».
    it('draws the frontier in parchment afar, and close up a brown stroke with a parchment one beside it', () => {
      expect(frontierStrokes(east, STYLE).map(({ role, color }) => [role, color])).toEqual([
        ['far', STYLE.parchmentColor],
        ['side', STYLE.parchmentColor],
        ['side', STYLE.parchmentColor],
        ['frontier', STYLE.frontierColor],
      ])
    })
  })

  describe('variants', () => {
    it('lays the parchment beside it on the unclaimed side, the run’s right — south of a run heading east', () => {
      const side = frontierStrokes(east, STYLE)[2]?.segments[0]
      // v grows southward on the grid.
      expect(side?.[0]?.v).toBeCloseTo(0.5 + STYLE.frontierSideGap, 9)
    })

    // The dev, 2026-10-29: « un troisième tracé après le parchemin […] pour suggérer une légère disparition ».
    it('lays the same line half gone beyond it, as far again, so the frontier fades out', () => {
      const fading = frontierStrokes(east, STYLE)[1]
      expect(fading?.segments[0]?.[0]?.v).toBeCloseTo(0.5 + 2 * STYLE.frontierSideGap, 9)
      expect(fading?.opacity).toBeCloseTo(STYLE.opacity * STYLE.frontierFadeShare, 9)
    })

    it('gives the brown stroke and the parchment beside it their own widths', () => {
      const [, , side, frontier] = frontierStrokes(east, STYLE)
      expect([side?.width, frontier?.width]).toEqual([STYLE.frontierSideWidth, STYLE.frontierWidth])
    })

    it('draws it thinner afar than close up', () => {
      const [far, , , frontier] = frontierStrokes(east, STYLE)
      expect(far?.width).toBeLessThan(frontier?.width ?? 0)
    })
  })

  // L3, L4: N/A — pure dressing of runs the derivation checked.

  describe('edge cases', () => {
    it('draws nothing for a year with no frontier, each pass empty', () => {
      expect(frontierStrokes([], STYLE).every(({ segments }) => segments.length === 0)).toBe(true)
    })
  })
})

/**
 * The second group inked, the first by the rule.
 * @param pair - a group's pair
 * @returns its ink
 */
const inkOf = (pair: readonly [number, number]) =>
  pair[0] === 1
    ? { color: '#aa2200', weight: 2, opacity: null, closeUpOnly: null, closePattern: null }
    : null

describe('the author’s ink and weight (CARTO-665)', () => {
  const line = [
    { u: 0, v: 0 },
    { u: 1, v: 0 },
  ]
  const borders = {
    between: [
      { pair: [0, 0] as const, lines: [line] },
      { pair: [1, 1] as const, lines: [line] },
    ],
    frontier: [],
  }

  describe('happy path', () => {
    it('draws an inked group apart, its core in the ink, its casing opposite, at its weight’s width, at the rule’s opacity', () => {
      const strokes = buildBorderStrokes(
        borders,
        { ...STYLE, showFrontier: false },
        () => 'solid',
        false,
        inkOf
      )
      const inlays = strokes.filter((stroke) => stroke.role === 'inlay')
      expect(inlays.map((stroke) => stroke.color)).toEqual([STYLE.coreColor, '#aa2200'])
      const edges = strokes.filter((stroke) => stroke.role === 'edge')
      expect(edges[1]?.color).toBe('#f3e7cd')
      expect(edges[1]?.width).toBe(STYLE.edgeWidth * strokeWeight(2))
      expect(edges[1]?.opacity).toBe(STYLE.opacity)
    })
  })

  describe('variants', () => {
    it('inks the one stroke of a patterned border', () => {
      const [stroke] = patternStrokes(
        'dashed',
        [],
        withInk(STYLE, {
          color: '#aa2200',
          weight: null,
          opacity: null,
          closeUpOnly: null,
          closePattern: null,
        })
      )
      expect(stroke?.color).toBe('#aa2200')
      expect(stroke?.width).toBe(STYLE.edgeWidth)
    })

    it('inks a border between vassals and draws it as wide as a border between sovereigns of that weight', () => {
      const [stroke] = patternStrokes(
        'solid',
        [],
        withInk(STYLE, {
          color: '#aa2200',
          weight: 0.5,
          opacity: null,
          closeUpOnly: null,
          closePattern: null,
        }),
        true
      )
      expect(stroke).toMatchObject({
        color: '#aa2200',
        width: STYLE.edgeWidth * strokeWeight(0.5),
        opacity: STYLE.vassalOpacity,
      })
    })

    it('keeps the rule’s colours and opacity under a weight alone', () => {
      const style = withInk(STYLE, {
        color: null,
        weight: 1.5,
        opacity: null,
        closeUpOnly: null,
        closePattern: null,
      })
      expect(style).toMatchObject({
        coreColor: STYLE.coreColor,
        opacity: STYLE.opacity,
        edgeWidth: STYLE.edgeWidth * strokeWeight(1.5),
      })
    })
  })

  // L3, L4: N/A — pure arithmetic over an ink the year's reader validated.

  describe('edge cases', () => {
    it('draws every group by the rule when none is inked', () => {
      const strokes = buildBorderStrokes(
        borders,
        { ...STYLE, showFrontier: false },
        () => 'solid',
        false
      )
      expect(strokes.filter((stroke) => stroke.role === 'edge')).toHaveLength(1)
    })
  })
})

// The dev, 2026-12-08: an opacity of the author's own, and a dressing laid close up only.
describe('the author’s opacity and reach', () => {
  const line = [
    { u: 0, v: 0 },
    { u: 1, v: 0 },
  ]
  const borders = {
    between: [
      { pair: [0, 0] as const, lines: [line] },
      { pair: [1, 1] as const, lines: [line] },
    ],
    frontier: [],
  }
  const ink = {
    color: '#aa2200',
    weight: null,
    opacity: 0.6,
    closeUpOnly: true,
    closePattern: 'dashed' as const,
  }

  describe('happy path', () => {
    it('draws every stroke of the group at the author’s opacity', () => {
      expect(withInk(STYLE, ink)).toMatchObject({
        opacity: 0.6,
        vassalOpacity: 0.6,
        frontierOpacity: 0.6,
      })
    })

    it('keeps the rule’s line afar and lays the author’s pattern close up', () => {
      const strokes = buildBorderStrokes(
        borders,
        { ...STYLE, showFrontier: false },
        () => 'solid',
        false,
        (pair) => (pair[0] === 1 ? ink : null)
      )
      // The rule's group whole, then the inked group's line afar and its dashes close up.
      expect(strokes.filter((stroke) => stroke.role === 'far')).toHaveLength(2)
      expect(strokes.filter((stroke) => stroke.role === 'edge')).toHaveLength(1)
      const close = strokes.filter((stroke) => stroke.phase === 'close')
      expect(close).toEqual([
        expect.objectContaining({ role: 'pattern', color: '#aa2200', opacity: 0.6, dashed: true }),
      ])
      const far = strokes.filter((stroke) => stroke.role === 'far')
      expect(far.every((stroke) => stroke.opacity === STYLE.opacity)).toBe(true)
    })
  })

  describe('a plain border laid close up only', () => {
    it('keeps the rule’s line afar, and lays the author’s edge and inlay close up', () => {
      const plain = { ...ink, closePattern: 'solid' as const }
      const strokes = buildBorderStrokes(
        borders,
        { ...STYLE, showFrontier: false },
        () => 'solid',
        false,
        (pair) => (pair[0] === 1 ? plain : null)
      )
      const inked = strokes.filter((stroke) => stroke.color === '#aa2200')
      expect(inked.map((stroke) => stroke.role)).toEqual(['inlay'])
      expect(strokes.filter((stroke) => stroke.role === 'edge')).toHaveLength(2)
      expect(strokes.filter((stroke) => stroke.role === 'far')).toHaveLength(2)
      expect(strokes.some((stroke) => stroke.role === 'far' && stroke.opacity === 0.6)).toBe(false)
    })
  })

  describe('variants', () => {
    it('fades a pass afar out and a pass close up in as the camera nears', () => {
      expect(closenessFactor('pattern', 0, 'far')).toBe(1)
      expect(closenessFactor('pattern', 1, 'far')).toBe(0)
      expect(closenessFactor('pattern', 0, 'close')).toBe(0)
      expect(closenessFactor('pattern', 1, 'close')).toBe(1)
    })
  })

  // L3, L4: N/A — pure arithmetic over an ink the year's reader validated.

  describe('edge cases', () => {
    it('leaves a pass with no phase as its role says', () => {
      expect(closenessFactor('pattern', 0)).toBe(1)
      expect(closenessFactor('edge', 0)).toBe(0)
    })
  })
})
