import { describe, expect, it, vi } from 'vitest'

import { atlasBoxOf } from './atlasBox'

const FRANCE = { id: 'france', rank: 'kingdom', suzerain: null }
const NORMANDY = { id: 'normandy', rank: 'duchy', suzerain: 'france' }
const BRITTANY = { id: 'brittany', rank: 'duchy', suzerain: 'normandy' }
const HRE = { id: 'hre', rank: null, suzerain: null }
const BOHEMIA = { id: 'bohemia', rank: 'kingdom', suzerain: 'hre' }
const YEAR = [FRANCE, NORMANDY, BRITTANY, HRE, BOHEMIA]

const draft = (suzerain: string | null, showInAtlas: boolean | null = null) => ({
  suzerain,
  rank: 'county',
  showInAtlas,
})

describe('atlasBoxOf', () => {
  describe('happy path', () => {
    it('gives a vassal of a duke a box, unticked while never touched', () => {
      expect(atlasBoxOf(draft('normandy'), 'brittany', YEAR)).toEqual({ shown: false })
    })

    it('gives no box to a sovereign', () => {
      expect(atlasBoxOf(draft(null), 'france', YEAR)).toBeNull()
    })

    // The dev, 2026-11-29: a direct vassal has the box too, ticked while untouched.
    it('gives a direct vassal a box, ticked while never touched', () => {
      expect(atlasBoxOf(draft('france'), 'normandy', YEAR)).toEqual({ shown: true })
    })
  })

  describe('variants', () => {
    it('ticks by default the box of a direct vassal of a king under the emperor', () => {
      expect(atlasBoxOf(draft('bohemia'), null, YEAR)).toEqual({ shown: true })
    })

    it('shows the author’s choice over the rule', () => {
      expect(atlasBoxOf(draft('normandy', true), 'brittany', YEAR)).toEqual({ shown: true })
      expect(atlasBoxOf(draft('bohemia', false), null, YEAR)).toEqual({ shown: false })
    })

    // Guard against a box read off the saved territory: the form's suzerain is the one that counts.
    it('follows the suzerain chosen in the form, not the one saved', () => {
      expect(atlasBoxOf(draft('france'), 'brittany', YEAR)).toEqual({ shown: true })
      expect(atlasBoxOf(draft(null), 'brittany', YEAR)).toBeNull()
    })

    it('reads a new territory, which has no id in the year yet', () => {
      expect(atlasBoxOf(draft('normandy'), null, YEAR)).toEqual({ shown: false })
    })
  })

  describe('managed errors', () => {
    // A choice left on a territory made a sovereign is kept in the draft and not read: no box.
    it('gives no box to a sovereign even with a choice left from before', () => {
      expect(atlasBoxOf(draft(null, false), 'brittany', YEAR)).toBeNull()
    })
  })

  describe('unmanaged errors', () => {
    it('throws on a suzerain the year lacks — the form offers none', () => {
      const silent = vi.spyOn(console, 'error').mockImplementation(() => undefined)
      expect(() => atlasBoxOf(draft('nobody'), null, YEAR)).toThrow(/names no territory/)
      silent.mockRestore()
    })
  })

  describe('edge cases', () => {
    it('reads the first territory of an empty year', () => {
      expect(atlasBoxOf(draft(null), null, [])).toBeNull()
    })
  })
})
