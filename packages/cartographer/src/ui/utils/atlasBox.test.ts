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

    it('gives no box to a sovereign nor to its direct vassal', () => {
      expect(atlasBoxOf(draft(null), 'france', YEAR)).toBeNull()
      expect(atlasBoxOf(draft('france'), 'normandy', YEAR)).toBeNull()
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

    // Guard against a box read off the saved polity: the form's suzerain is the one that counts.
    it('follows the suzerain chosen in the form, not the one saved', () => {
      expect(atlasBoxOf(draft('france'), 'brittany', YEAR)).toBeNull()
      expect(
        atlasBoxOf(draft('brittany'), 'normandy', [
          FRANCE,
          NORMANDY,
          { ...BRITTANY, suzerain: 'france' },
        ])
      ).toEqual({ shown: false })
    })

    it('reads a new polity, which has no id in the year yet', () => {
      expect(atlasBoxOf(draft('normandy'), null, YEAR)).toEqual({ shown: false })
    })
  })

  describe('managed errors', () => {
    // A choice left on a polity moved up to the first rank is kept in the draft and not read: no box.
    it('gives no box to a direct vassal even with a choice left from before', () => {
      expect(atlasBoxOf(draft('france', false), 'brittany', YEAR)).toBeNull()
    })
  })

  describe('unmanaged errors', () => {
    it('throws on a suzerain the year lacks — the form offers none', () => {
      const silent = vi.spyOn(console, 'error').mockImplementation(() => undefined)
      expect(() => atlasBoxOf(draft('nobody'), null, YEAR)).toThrow(/names no polity/)
      silent.mockRestore()
    })
  })

  describe('edge cases', () => {
    it('reads the first polity of an empty year', () => {
      expect(atlasBoxOf(draft(null), null, [])).toBeNull()
    })
  })
})
