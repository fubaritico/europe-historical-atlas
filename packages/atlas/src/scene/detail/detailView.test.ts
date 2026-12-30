import { describe, expect, it } from 'vitest'

import { tierLevels } from '@europe-historical-atlas/core/pipeline/imageTiles'

import { DETAIL_HYSTERESIS, DETAIL_LEVELS, levelAt, nameReachAt } from './detailLevels'
import {
  DETAIL_FADE_SECONDS,
  FADE_GAP_SECONDS,
  createDetailState,
  fadeView,
  viewOf,
} from './detailView'

import type { DetailLevel } from './detailLevels'

/**
 * A level of the pyramid.
 * @param index - furthest first
 * @returns it
 */
function entry(index: number): DetailLevel {
  const level = DETAIL_LEVELS[index]
  if (level === undefined) throw new Error(`no level ${String(index)}`)
  return level
}

/**
 * The ranks of vassals each level shows, furthest first.
 * @param deepest - the year's deepest rank
 * @returns one count a level
 */
function ranksShown(deepest: number): number[] {
  return DETAIL_LEVELS.map((level) => viewOf(level, deepest, true).vassals)
}

describe('levelAt', () => {
  describe('happy path', () => {
    it('chooses the deepest level whose stop the zoom has passed', () => {
      expect([
        levelAt(0, 0, DETAIL_LEVELS),
        levelAt(0.5, 0, DETAIL_LEVELS),
        levelAt(0.7, 0, DETAIL_LEVELS),
        levelAt(0.9, 0, DETAIL_LEVELS),
      ]).toEqual([0, 1, 2, 3])
    })
  })

  describe('nameReachAt', () => {
    it('keeps every name at the levels with no reach', () => {
      expect(nameReachAt(DETAIL_LEVELS, 1, 0.5)).toBe(Number.POSITIVE_INFINITY)
    })

    it('tightens the reach across the last level, toward the closest zoom', () => {
      const last = DETAIL_LEVELS.length - 1
      const [start, end] = entry(last).nameReach
      const from = entry(last).from
      expect(nameReachAt(DETAIL_LEVELS, last, from)).toBeCloseTo(start)
      expect(nameReachAt(DETAIL_LEVELS, last, (from + 1) / 2)).toBeCloseTo((start + end) / 2)
      expect(nameReachAt(DETAIL_LEVELS, last, 1)).toBeCloseTo(end)
    })

    it('holds a level’s reach when its two ends are alike', () => {
      expect(nameReachAt(DETAIL_LEVELS, 2, 0.7)).toBe(entry(2).nameReach[0])
    })
  })

  describe('variants', () => {
    it('keeps a level just past its stop on the way back, by the hysteresis', () => {
      const stop = entry(1).from
      expect(levelAt(stop - DETAIL_HYSTERESIS / 2, 1, DETAIL_LEVELS)).toBe(1)
      expect(levelAt(stop - DETAIL_HYSTERESIS * 2, 1, DETAIL_LEVELS)).toBe(0)
    })

    it('enters a level only at its stop, not within the hysteresis below it', () => {
      expect(levelAt(entry(1).from - DETAIL_HYSTERESIS / 2, 0, DETAIL_LEVELS)).toBe(0)
    })

    it('takes a level inserted between two others as one more row', () => {
      const pyramid = [entry(0), { ...entry(1), from: 0.3 }, entry(1), entry(2)]
      expect(levelAt(0.35, 0, pyramid)).toBe(1)
      expect(levelAt(0.5, 0, pyramid)).toBe(2)
    })
  })

  // L3: N/A — every zoom chooses a level.
  // L4: N/A — pure arithmetic.

  describe('edge cases', () => {
    it('jumps across several stops at once on a fast zoom', () => {
      expect(levelAt(1, 0, DETAIL_LEVELS)).toBe(3)
    })
  })
})

describe('viewOf', () => {
  it('shows afar the capitals’ points, whole names and no vassal', () => {
    expect(viewOf(entry(0), 2, true)).toEqual({
      watermark: 1,
      vassals: 0,
      cityPoints: { capital: 1, 'large-city': 0, city: 0 },
      cityNames: { capital: 0, 'large-city': 0, city: 0 },
      nameReach: Number.POSITIVE_INFINITY,
      reachShare: 0,
      citiesOverNames: false,
      closeness: 0,
      banner: false,
    })
  })

  it('shows at the second level the names at 40 %, the direct vassals and the capitals’ names', () => {
    expect(viewOf(entry(1), 2, true)).toMatchObject({
      watermark: expect.closeTo(0.4) as number,
      vassals: 1,
      cityNames: { capital: 1, 'large-city': 0, city: 0 },
    })
  })

  it('shows at the third level the names at 40 %, two ranks of vassals and every city with its name', () => {
    expect(viewOf(entry(2), 2, true)).toMatchObject({
      watermark: expect.closeTo(0.4) as number,
      vassals: 2,
      cityNames: { capital: 1, 'large-city': 1, city: 1 },
    })
  })

  // ATLAS-838: Bohemia, a vassal's vassal in 1500, is seen whole before Moravia, the Lusatias and Silesia part it.
  it('opens one rank of vassals a stop, the third and deeper at the closest only', () => {
    expect(ranksShown(3)).toEqual([0, 1, 2, 3])
    expect(ranksShown(5)).toEqual([0, 1, 2, 5])
  })

  // The bands baked in a stop's image tiles are those of its rank: a stop showing another would wear the wrong bands.
  it('shows at each stop the rank its image tiles are baked for', () => {
    expect(ranksShown(3)).toEqual(DETAIL_LEVELS.map((_level, tier) => tierLevels(tier, 4).level))
  })

  it('never goes past the year’s deepest rank', () => {
    expect(ranksShown(1)).toEqual([0, 1, 1, 1])
  })

  it('raises the territory’s banner from level 2 on, the last two levels only', () => {
    expect([0, 1, 2, 3].map((index) => viewOf(entry(index), 2, true).banner)).toEqual([
      false,
      false,
      true,
      true,
    ])
  })

  it('shows every vassal at every level when the panel’s switch is off', () => {
    expect(viewOf(entry(0), 2, false).vassals).toBe(2)
  })

  it('shows no vassal in a year that has none, even close', () => {
    expect(viewOf(entry(2), 0, true).vassals).toBe(0)
  })
})

describe('fadeView', () => {
  it('moves every value toward its target at one range per fade length', () => {
    const from = viewOf(entry(0), 2, true)
    const to = viewOf(entry(2), 2, true)

    const half = fadeView(from, to, DETAIL_FADE_SECONDS / 2, 2)

    expect(half.watermark).toBeCloseTo(1 - 0.5)
    expect(half.vassals).toBeCloseTo(1)
    expect(half.cityNames.city).toBeCloseTo(0.5)
  })

  it('turns the banner at once, with the level, never faded', () => {
    const from = viewOf(entry(1), 2, true)
    const to = viewOf(entry(2), 2, true)

    expect(fadeView(from, to, 0.01, 2).banner).toBe(true)
    expect(fadeView(to, from, 0.01, 2).banner).toBe(false)
  })

  it('stops at the target, never past it', () => {
    const from = viewOf(entry(0), 2, true)
    const to = viewOf(entry(2), 2, true)

    expect(fadeView(from, to, 10, 2)).toEqual(to)
  })

  it('does not move when no time has passed, or a clock went back', () => {
    const from = viewOf(entry(0), 2, true)
    const to = viewOf(entry(2), 2, true)

    // The reach is not faded: it is the zoom's, taken at once.
    expect(fadeView(from, to, 0, 2)).toEqual({
      ...from,
      nameReach: to.nameReach,
      citiesOverNames: to.citiesOverNames,
      banner: to.banner,
    })
    expect(fadeView(from, to, -1, 2)).toEqual({
      ...from,
      nameReach: to.nameReach,
      citiesOverNames: to.citiesOverNames,
      banner: to.banner,
    })
  })

  // The far cities sprang out and back at the stop where the reach begins (review ARCH-001 of 2026-12-29).
  it('brings the cities’ fading in and out over the time of the fade, its last reach held on the way out', () => {
    const [none, reached] = [viewOf(entry(1), 2, true), viewOf(entry(2), 2, true)]
    const half = DETAIL_FADE_SECONDS / 2

    const coming = fadeView(none, reached, half, 2)
    expect([coming.nameReach, coming.reachShare]).toEqual([1.5, 0.5])
    const leaving = fadeView(reached, none, half, 2)
    expect([leaving.nameReach, leaving.reachShare]).toEqual([1.5, 0.5])
    const left = fadeView(leaving, none, half, 2)
    expect([left.nameReach, left.reachShare]).toEqual([Number.POSITIVE_INFINITY, 0])
  })
})

describe('createDetailState', () => {
  it('starts on the first frame’s level with no fade', () => {
    const state = createDetailState()

    expect(state.frame(0.9, 0, 1, true, 100).watermark).toBeCloseTo(0.4)
  })

  it('fades to a new level over time, whatever the zoom does meanwhile', () => {
    const state = createDetailState()
    state.frame(0, 0, 1, true, 100)
    // Frames at 60 a second: half the fade, then well past it.
    let at = 0
    const runTo = (until: number, zoom: number) => {
      let view = state.frame(zoom, at, 1, true, 100)
      while (at < until) {
        at = Math.min(until, at + 1 / 60)
        view = state.frame(zoom, at, 1, true, 100)
      }
      return view
    }
    const mid = runTo(DETAIL_FADE_SECONDS / 2, 0.9)
    const end = runTo(DETAIL_FADE_SECONDS * 2, 0.95)

    expect(mid.cityNames.city).toBeCloseTo(0.5, 1)
    expect(end.cityNames.city).toBe(1)
  })

  // Review QUAL-001 of 2026-12-30: at the year's depth a fade, one rank of a year of three came in three times too fast.
  it.each([
    ['one rank', 0.7, 0.9, 2.5],
    ['three ranks', 0, 0.9, 1.5],
    ['one rank, going back out', 0.9, 0.7, 2.5],
  ])('takes the time of the fade for %s of vassals', (_ranks, from, to, halfway) => {
    const state = createDetailState()
    state.frame(from, 0, 3, true, 100)
    const frames = Math.round((DETAIL_FADE_SECONDS / 2) * 100)
    let vassals = 0
    for (let i = 1; i <= frames; i++) vassals = state.frame(to, i / 100, 3, true, 100).vassals
    expect(vassals).toBeCloseTo(halfway)
  })

  // ATLAS-304, review QUAL-001: the map draws only when something changes, so a frame may follow a rest of seconds.
  it('still fades after a rest: the first frame counts no more than a short gap', () => {
    const state = createDetailState()
    state.frame(0, 0, 1, true, 100)
    const after = state.frame(0.9, 1.5, 1, true, 100)
    expect(after.cityNames.city).toBeCloseTo(FADE_GAP_SECONDS / DETAIL_FADE_SECONDS)
  })

  // The dev, 2026-11-09: the dashes crawled at every zoom — they lie still within a level, laid again at the next.
  it('holds the dashes’ scale while the level lasts, and takes the new one at the next level', () => {
    const state = createDetailState()
    const scales = [
      state.frame(0.1, 0, 1, true, 100),
      state.frame(0.3, 0.1, 1, true, 180),
      state.frame(0.9, 0.2, 1, true, 900),
      state.frame(0.95, 0.3, 1, true, 1200),
    ].map(({ dashPixelsPerUnit }) => dashPixelsPerUnit)
    expect(scales).toEqual([100, 100, 900, 900])
  })
})
