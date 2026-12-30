import { describe, expect, it, vi } from 'vitest'

import { createBannerHover } from './bannerHover'

import type { BannerHoverDeps, DescribedTerritory } from './bannerHover'
import type { UvPoint } from '@europe-historical-atlas/core/data/coastlineSource'
import type { TerritoryLocator } from '@europe-historical-atlas/core/data/territoryAt'

/** West of u = 0.5 the kingdom, whose east half is a duchy owing it; east of it the sea. */
const LOCATOR: TerritoryLocator = {
  deepestAt: ({ u }) => (u < 0.25 ? 'kingdom' : u < 0.5 ? 'duchy' : null),
  territoryAt: ({ u }, level) =>
    u < 0.25 ? 'kingdom' : u < 0.5 ? (level >= 1 ? 'duchy' : 'kingdom') : null,
  centreOf: (id) => (id === 'kingdom' ? { u: 0.2, v: 0.5 } : { u: 0.4, v: 0.5 }),
}

const TERRITORIES: Record<string, DescribedTerritory> = {
  kingdom: { name: 'Kingdom of France', title: null, rank: 'kingdom', colour: 'rgb(5, 93, 217)' },
  duchy: { name: 'Duchy of Aquitaine', title: null, rank: 'duchy', colour: 'rgb(7, 104, 240)' },
}

/**
 * A hover over the fixture, its banner and its warnings recorded.
 * @param overrides - what a test changes
 * @returns the hover and its spies
 */
function setup(overrides: Partial<BannerHoverDeps> = {}): {
  hover: ReturnType<typeof createBannerHover>
  show: ReturnType<typeof vi.fn>
  hide: ReturnType<typeof vi.fn>
  warn: ReturnType<typeof vi.fn>
} {
  const show = vi.fn()
  const hide = vi.fn()
  const warn = vi.fn()
  const hover = createBannerHover({
    locator: () => LOCATOR,
    describe: (id) => TERRITORIES[id] ?? null,
    ground: ({ u, v }: UvPoint) => [u * 10, 1, v * 10],
    banner: { show, hide },
    warn,
    ...overrides,
  })
  return { hover, show, hide, warn }
}

describe('createBannerHover', () => {
  describe('happy path', () => {
    it('raises the banner of the territory the pointer rests on, at its centre', () => {
      const { hover, show } = setup()
      hover.point({ u: 0.1, v: 0.5 })
      expect(show).toHaveBeenCalledWith({
        degree: 5,
        finial: 'openCrown',
        colour: 'rgb(5, 93, 217)',
        name: { lines: ['Kingdom of', 'France'], titled: true },
        ground: [2, 1, 5],
      })
    })

    it('hides the banner when the pointer leaves the land', () => {
      const { hover, hide } = setup()
      hover.point({ u: 0.1, v: 0.5 })
      hover.point({ u: 0.9, v: 0.5 })
      expect(hide).toHaveBeenCalledOnce()
    })
  })

  describe('variants', () => {
    // ATLAS-815
    it('writes the title over a name that has none', () => {
      const { hover, show } = setup({
        describe: () => ({
          name: 'Lyonnaise',
          title: 'Province de',
          rank: 'province',
          colour: '#a45a4a',
        }),
      })
      hover.point({ u: 0.1, v: 0.5 })
      expect(show).toHaveBeenCalledWith(
        expect.objectContaining({
          degree: 4,
          name: { lines: ['Province de', 'Lyonnaise'], titled: true },
        })
      )
    })

    it('shows a vassal as its suzerain from afar', () => {
      const { hover, show } = setup()
      hover.point({ u: 0.4, v: 0.5 })
      expect(show).toHaveBeenLastCalledWith(expect.objectContaining({ degree: 5 }))
    })

    it('hands the banner to the vassal when the zoom reveals it', () => {
      const { hover, show } = setup()
      hover.point({ u: 0.4, v: 0.5 })
      hover.setDetail(1)
      expect(show).toHaveBeenLastCalledWith(
        expect.objectContaining({ degree: 4, ground: [4, 1, 5] })
      )
    })

    it('follows the level the detail rounds to, not the detail mid-fade', () => {
      const { hover, show } = setup()
      hover.point({ u: 0.4, v: 0.5 })
      hover.setDetail(0.4)
      expect(show).toHaveBeenCalledOnce()
      hover.setDetail(0.6)
      expect(show).toHaveBeenCalledTimes(2)
    })

    it('does not redraw the banner while the pointer moves within one territory', () => {
      const { hover, show } = setup()
      hover.point({ u: 0.05, v: 0.5 })
      hover.point({ u: 0.15, v: 0.3 })
      expect(show).toHaveBeenCalledOnce()
    })

    // The dev, 2026-12-01: the size by the degree, the finial by the rank — an emirate's orb bears a crescent.
    it('gives the banner its rank’s own finial at its degree’s size', () => {
      const { hover, show } = setup({
        describe: () => ({
          name: 'Emirate of Saragossa',
          title: null,
          rank: 'emirate',
          colour: 'rgb(1, 2, 3)',
        }),
      })
      hover.point({ u: 0.1, v: 0.5 })
      expect(show).toHaveBeenCalledWith(
        expect.objectContaining({ degree: 3, finial: 'orbCrescent' })
      )
    })

    it('takes the banner down when the level lowers banners, and raises none while it does', () => {
      const { hover, show, hide } = setup()
      hover.point({ u: 0.1, v: 0.5 })
      hover.setRaised(false)
      expect(hide).toHaveBeenCalledOnce()
      hover.point({ u: 0.4, v: 0.5 })
      expect(show).toHaveBeenCalledOnce()
    })

    it('raises the banner where the pointer rests when the level raises banners again', () => {
      const { hover, show } = setup()
      hover.setRaised(false)
      hover.point({ u: 0.1, v: 0.5 })
      expect(show).not.toHaveBeenCalled()
      hover.setRaised(true)
      expect(show).toHaveBeenCalledWith(expect.objectContaining({ degree: 5 }))
    })

    it('asks again where the pointer rests when the year changes under it', () => {
      let locator: TerritoryLocator | null = LOCATOR
      const { hover, show } = setup({ locator: () => locator })
      hover.point({ u: 0.1, v: 0.5 })
      locator = { ...LOCATOR, territoryAt: () => 'duchy' }
      hover.setDetail(0)
      expect(show).toHaveBeenLastCalledWith(expect.objectContaining({ degree: 4 }))
    })
  })

  describe('managed errors', () => {
    it('shows no banner for a rank with no score, and says so once', () => {
      const { hover, show, warn } = setup({
        describe: () => ({
          name: 'Despotate of Epirus',
          title: null,
          rank: 'despotate',
          colour: 'rgb(1, 2, 3)',
        }),
      })
      hover.point({ u: 0.1, v: 0.5 })
      hover.point({ u: 0.9, v: 0.5 })
      hover.point({ u: 0.1, v: 0.5 })
      expect(show).not.toHaveBeenCalled()
      expect(warn).toHaveBeenCalledOnce()
      expect(warn.mock.calls[0]?.[0]).toContain('despotate')
    })

    it('shows no banner for a territory drawn with no fill, and says so', () => {
      const { hover, show, warn } = setup({
        describe: () => ({ name: 'Cumans', title: null, rank: 'tribe', colour: null }),
      })
      hover.point({ u: 0.1, v: 0.5 })
      expect(show).not.toHaveBeenCalled()
      expect(warn.mock.calls[0]?.[0]).toContain('no colour')
    })

    it('shows no banner for a territory the year does not describe', () => {
      const { hover, show, warn } = setup({ describe: () => null })
      hover.point({ u: 0.1, v: 0.5 })
      expect(show).not.toHaveBeenCalled()
      expect(warn).toHaveBeenCalledOnce()
    })
  })

  describe('unmanaged errors', () => {
    it('lets a rank missing from the registry say « none »', () => {
      const { hover, warn } = setup({
        describe: () => ({ name: 'Somewhere', title: null, rank: null, colour: 'rgb(1, 2, 3)' }),
      })
      hover.point({ u: 0.1, v: 0.5 })
      expect(warn.mock.calls[0]?.[0]).toContain('none')
    })
  })

  describe('edge cases', () => {
    it('shows nothing before a year, and hides nothing it never showed', () => {
      const { hover, show, hide } = setup({ locator: () => null })
      hover.point({ u: 0.1, v: 0.5 })
      hover.point(null)
      expect(show).not.toHaveBeenCalled()
      expect(hide).not.toHaveBeenCalled()
    })

    it('hides the banner when the pointer is gone', () => {
      const { hover, hide } = setup()
      hover.point({ u: 0.1, v: 0.5 })
      hover.point(null)
      expect(hide).toHaveBeenCalledOnce()
    })
  })
})
