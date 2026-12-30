import { describe, expect, it, vi } from 'vitest'

import { atlasDisplay } from './atlasDisplay'

import type { DisplayedTerritory } from './atlasDisplay'

const p = (
  id: string,
  suzerain: string | null = null,
  rank: string | null = null,
  showInAtlas?: boolean
): DisplayedTerritory => ({
  id,
  suzerain,
  rank,
  ...(showInAtlas === undefined ? {} : { showInAtlas }),
})

/**
 * France with Normandy and, under it, Brittany and a lord of Brittany; the Empire with Bohemia a kingdom and Saxony a
 * duchy, a march under each.
 */
const YEAR = [
  p('france', null, 'kingdom'),
  p('normandy', 'france', 'duchy'),
  p('brittany', 'normandy', 'duchy'),
  p('leon', 'brittany', 'viscounty'),
  p('hre', null, null),
  p('bohemia', 'hre', 'kingdom'),
  p('moravia', 'bohemia', 'march'),
  p('saxony', 'hre', 'duchy'),
  p('meissen', 'saxony', 'march'),
]

describe('atlasDisplay', () => {
  describe('happy path', () => {
    it('shows a sovereign and its direct vassals', () => {
      const display = atlasDisplay(YEAR)
      expect(display.isShown('france')).toBe(true)
      expect(display.isShown('normandy')).toBe(true)
    })

    it('folds a vassal of a duke into that duke', () => {
      const display = atlasDisplay(YEAR)
      expect(display.isShown('brittany')).toBe(false)
      expect(display.receiverOf('brittany')).toBe('normandy')
    })
  })

  describe('variants', () => {
    // Guard against a default read off the depth alone: both marches sit at depth 2 under the Empire.
    it('shows by default the direct vassal of a king under the emperor, not a duke’s', () => {
      const display = atlasDisplay(YEAR)
      expect(display.isShown('moravia')).toBe(true)
      expect(display.isShown('meissen')).toBe(false)
    })

    // Guard against « a king's vassal is shown » read at every depth: below the second rank the rule folds.
    it('folds by default a vassal of a king who sits two ranks down himself', () => {
      const year = [...YEAR, p('man', 'moravia', 'kingdom'), p('lord', 'man', 'lordship')]
      const display = atlasDisplay(year)
      expect(display.isShown('lord')).toBe(false)
      expect(display.receiverOf('lord')).toBe('moravia')
    })

    // Guard against the sovereign's rank being asked: the Empire of 1200 carries none.
    it('reads the direct suzerain’s rank, whatever the sovereign’s', () => {
      const ranked = YEAR.map((territory) =>
        territory.id === 'hre' ? p('hre', null, 'empire') : territory
      )
      expect(atlasDisplay(ranked).isShown('moravia')).toBe(true)
      expect(atlasDisplay(YEAR).isShown('moravia')).toBe(true)
    })

    it('gives the box to every territory that owes homage, and none to a sovereign', () => {
      const display = atlasDisplay(YEAR)
      expect(display.hasBox('france')).toBe(false)
      expect(display.hasBox('normandy')).toBe(true)
      expect(display.hasBox('brittany')).toBe(true)
      expect(display.hasBox('leon')).toBe(true)
    })

    it('shows a territory whose box is ticked where the rule would fold it', () => {
      const year = YEAR.map((territory) =>
        territory.id === 'brittany' ? p('brittany', 'normandy', 'duchy', true) : territory
      )
      expect(atlasDisplay(year).isShown('brittany')).toBe(true)
    })

    it('folds a territory whose box is unticked where the rule would show it', () => {
      const year = YEAR.map((territory) =>
        territory.id === 'moravia' ? p('moravia', 'bohemia', 'march', false) : territory
      )
      expect(atlasDisplay(year).isShown('moravia')).toBe(false)
    })

    // Guard against a receiver read one rank up only: Léon's suzerain, Brittany, is folded too.
    it('folds a territory under a folded one into the first suzerain shown', () => {
      expect(atlasDisplay(YEAR).receiverOf('leon')).toBe('normandy')
    })

    it('folds a deep territory into a ticked suzerain between it and the duke', () => {
      const year = YEAR.map((territory) =>
        territory.id === 'brittany' ? p('brittany', 'normandy', 'duchy', true) : territory
      )
      expect(atlasDisplay(year).receiverOf('leon')).toBe('brittany')
    })

    it('answers a shown territory as its own receiver', () => {
      expect(atlasDisplay(YEAR).receiverOf('normandy')).toBe('normandy')
    })
  })

  describe('managed errors', () => {
    // The dev, 2026-11-29: a direct vassal can be taken off the general map — the Empire's counties and lordships.
    it('folds a direct vassal whose box is unticked into its sovereign, its own vassals with it', () => {
      const year = YEAR.map((territory) =>
        territory.id === 'normandy' ? p('normandy', 'france', 'duchy', false) : territory
      )
      const display = atlasDisplay(year)
      expect(display.isShown('normandy')).toBe(false)
      expect(display.receiverOf('normandy')).toBe('france')
      expect(display.receiverOf('brittany')).toBe('france')
    })

    // A sovereign has no box: nothing stands above it to be folded into.
    it('shows a sovereign even when its file says not to', () => {
      const year = YEAR.map((territory) =>
        territory.id === 'france' ? p('france', null, 'kingdom', false) : territory
      )
      expect(atlasDisplay(year).isShown('france')).toBe(true)
    })

    it('says a loop of homage through the reporter it is given', () => {
      const report = vi.fn()
      atlasDisplay([p('a', 'b'), p('b', 'a')], report)
      expect(report).toHaveBeenCalledTimes(1)
    })
  })

  describe('unmanaged errors', () => {
    it('throws on an id that names no territory of the year', () => {
      expect(() => atlasDisplay(YEAR).isShown('nobody')).toThrow(/names no territory/)
    })
  })

  describe('edge cases', () => {
    it('reads a year with no territory', () => {
      expect(() => atlasDisplay([])).not.toThrow()
    })

    it('folds a vassal at depth 2 whose suzerain has no rank', () => {
      const display = atlasDisplay([p('a'), p('b', 'a'), p('c', 'b')])
      expect(display.isShown('c')).toBe(false)
    })
  })
})
