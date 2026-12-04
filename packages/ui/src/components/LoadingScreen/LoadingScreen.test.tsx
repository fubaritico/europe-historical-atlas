import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { catalogueMismatches } from '@europe-historical-atlas/core/i18n/catalogue'
import { createLocaleStore } from '@europe-historical-atlas/core/i18n/localeStore'

import { createAtlasStore, interfaceSideOf } from '../../state/atlasStore'
import { LocaleProvider } from '../LocaleProvider'

import { HERO_TURN_FLOOR_MS } from './hooks/useHeroTurn'
import { SCREEN_FADE_MS } from './hooks/useScreenLeaving'
import { LOADING_SCREEN_MESSAGES } from './i18n'
import { LoadingScreen } from './LoadingScreen'

import type { LoadingPicture } from '../../state/atlasStore'
import type { HeroComposition } from '@europe-historical-atlas/core/data/heroes'

/** Four views of the map and a portrait, as the map draws them. */
const PICTURES: readonly LoadingPicture[] = [
  {
    id: 'loin',
    kind: 'map',
    avif: 'loin-800.avif 800w, loin-1600.avif 1600w',
    webp: 'loin-800.webp 800w, loin-1600.webp 1600w',
    src: 'loin-800.webp',
    position: '35% 55%',
  },
  {
    id: 'durer',
    kind: 'portrait',
    avif: 'durer-800.avif 800w',
    webp: 'durer-800.webp 800w',
    src: 'durer-800.webp',
    position: '50% 30%',
    credit: 'Albrecht Dürer, Charlemagne, 1512',
  },
  ...['sud', 'est', 'nord'].map((id): LoadingPicture => ({
    id,
    kind: 'map',
    avif: `${id}-800.avif 800w`,
    webp: `${id}-800.webp 800w`,
    src: `${id}-800.webp`,
    position: '50% 50%',
  })),
]

/** The hero the page composed: lot B's two maps on a diagonal. */
const FIRST: HeroComposition = { template: 'diagonale', fragments: ['loin', 'sud'] }

/**
 * Stand in for the reader's motion setting — `matchMedia` is absent from jsdom.
 * @param reduced - whether they asked for less motion
 */
function motion(reduced: boolean): void {
  vi.stubGlobal(
    'matchMedia',
    (
      query: string
    ): Pick<MediaQueryList, 'matches' | 'addEventListener' | 'removeEventListener'> => ({
      matches: reduced && query === '(prefers-reduced-motion: reduce)',
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    })
  )
}

/**
 * A screen over a store, in English.
 * @param store - the store; a fresh one, the atlas opening, by default
 * @returns the store
 */
function setup(store = createAtlasStore()) {
  render(
    <LocaleProvider store={createLocaleStore('en')}>
      <LoadingScreen side={interfaceSideOf(store)} />
    </LocaleProvider>
  )
  return store
}

/**
 * The heroes laid on the screen, in their order.
 * @returns their elements
 */
function heroes(): HTMLElement[] {
  return [...document.querySelectorAll<HTMLElement>('.atlas-loading-screen__hero')]
}

/**
 * The pictures of a hero, by their names.
 * @param hero - the hero
 * @returns the `src` of each of its fragments' images, in their order
 */
function sources(hero: HTMLElement | undefined): (string | null)[] {
  return [...(hero?.querySelectorAll('img') ?? [])].map((image) => image.getAttribute('src'))
}

/**
 * The pictures of the hero faded in.
 * @returns their `src`, in their order
 */
function shown(): (string | null)[] {
  return sources(
    document.querySelector<HTMLElement>('.atlas-loading-screen__hero.is-shown') ?? undefined
  )
}

/**
 * Load and decode every fragment of a hero, as the browser would.
 * @param index - the hero's index
 */
async function arrive(index: number): Promise<void> {
  const images = [...(heroes()[index]?.querySelectorAll('img') ?? [])]
  if (images.length === 0) throw new Error(`no hero ${String(index)} is laid`)
  await act(async () => {
    images.forEach((image) => fireEvent.load(image))
    await Promise.resolve()
  })
}

/**
 * Let time pass.
 * @param ms - how long
 */
function wait(ms: number): void {
  act(() => {
    vi.advanceTimersByTime(ms)
  })
}

/**
 * A screen whose pictures and first hero are drawn.
 * @param first - the page's first hero
 * @returns the store
 */
function drawn(first: HeroComposition | null = FIRST) {
  const store = setup()
  act(() => {
    store.getState().picturesDrawn(PICTURES, first)
  })
  return store
}

/** What `decode` answers — jsdom has none. */
let decode: () => Promise<void>

beforeEach(() => {
  motion(false)
  decode = () => Promise.resolve()
  Object.defineProperty(HTMLImageElement.prototype, 'decode', {
    configurable: true,
    value: () => decode(),
  })
  // Each new hero composed with the first template and fragments that fit, from a still chance.
  vi.spyOn(Math, 'random').mockReturnValue(0)
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  Reflect.deleteProperty(HTMLImageElement.prototype, 'decode')
})

describe('LoadingScreen', () => {
  describe('happy path', () => {
    it('opens with the pages’ title band and the Λ spinning, then shows the first map’s progress once it has begun', () => {
      const store = setup()
      expect(screen.getByRole('region', { name: 'Opening the atlas' })).toBeTruthy()
      expect(
        screen.getByRole('heading', { level: 1, name: 'Europe Historical Atlas' })
      ).toBeTruthy()
      // It turns without a rest (the dev, 2026-12-03: « il doit tourner tout le temps »).
      expect(document.querySelector('.atlas-logo')?.className.split(' ')).toEqual(
        expect.arrayContaining(['pastille', 'anime', 'tourne'])
      )
      expect(screen.queryByRole('progressbar')).toBeNull()
      act(() => {
        store.getState().loadingBegan('Lecture du relief…')
        store.getState().loadingReported(42, 'Tracé des frontières…')
      })
      const bar = screen.getByRole('progressbar', { name: 'Tracé des frontières…' })
      expect(bar.getAttribute('aria-valuenow')).toBe('42')
      expect(screen.getByText('42 %')).toBeTruthy()
    })

    it('shows the hero the page composed, each fragment in two formats at its place’s width, cropped on its focus', () => {
      drawn()
      expect(shown()).toEqual(['loin-800.webp', 'sud-800.webp'])
      const hero = heroes()[0]
      expect(hero?.className.split(' ')).toEqual(expect.arrayContaining(['is-shown', 'is-sepia']))
      const fragment = hero?.querySelector<HTMLElement>('.atlas-loading-screen__fragment')
      const formats = [...(fragment?.querySelectorAll('source') ?? [])]
      expect(formats.map((source) => [source.type, source.getAttribute('srcset')])).toEqual([
        ['image/avif', 'loin-800.avif 800w, loin-1600.avif 1600w'],
        ['image/webp', 'loin-800.webp 800w, loin-1600.webp 1600w'],
      ])
      // The diagonal's first map: 0.75 of the band enlarged 1.8 times, the whole width asked for.
      expect(formats[0]?.getAttribute('sizes')).toBe('100vw')
      expect(fragment?.style.transform).toBe('scale(1.8) rotate(-6deg)')
      expect(fragment?.querySelector('img')?.style.objectPosition).toBe('35% 55%')
    })

    it('lays the next hero at once, unseen, its fragments fetched after the first’s and none of them', () => {
      drawn()
      expect(heroes()).toHaveLength(2)
      expect(heroes()[1]?.className.split(' ')).not.toContain('is-shown')
      expect(sources(heroes()[1])).toEqual(['est-800.webp', 'nord-800.webp'])
      const priorities = heroes().map((hero) =>
        [...hero.querySelectorAll('img')].map((image) => image.getAttribute('fetchpriority'))
      )
      expect(priorities).toEqual([
        ['high', 'high'],
        ['low', 'low'],
      ])
    })
  })

  describe('variants', () => {
    it('fades the next hero in at the floor when it was ready before', async () => {
      vi.useFakeTimers()
      drawn()
      await arrive(1)
      wait(HERO_TURN_FLOOR_MS - 1)
      expect(shown()).toEqual(['loin-800.webp', 'sud-800.webp'])
      wait(1)
      expect(shown()).toEqual(['est-800.webp', 'nord-800.webp'])
    })

    it('waits for the next hero as long as it takes to be ready — the turn is measured (H6)', async () => {
      vi.useFakeTimers()
      drawn()
      wait(HERO_TURN_FLOOR_MS * 2)
      expect(shown()).toEqual(['loin-800.webp', 'sud-800.webp'])
      await arrive(1)
      wait(0)
      expect(shown()).toEqual(['est-800.webp', 'nord-800.webp'])
    })

    it('composes three heroes a visit, then turns through them again', async () => {
      vi.useFakeTimers()
      drawn()
      await arrive(0)
      await arrive(1)
      wait(HERO_TURN_FLOOR_MS)
      expect(heroes()).toHaveLength(3)
      await arrive(2)
      wait(HERO_TURN_FLOOR_MS)
      expect(shown()).toEqual(sources(heroes()[2]))
      wait(HERO_TURN_FLOOR_MS)
      expect(heroes()).toHaveLength(3)
      expect(shown()).toEqual(['loin-800.webp', 'sud-800.webp'])
    })

    it('says the credit of the portrait shown, and none for a hero of maps', async () => {
      vi.useFakeTimers()
      drawn({ template: 'portrait-droite', fragments: ['loin', 'durer'] })
      expect(document.querySelector('.atlas-loading-screen__credit')?.textContent).toBe(
        'Albrecht Dürer, Charlemagne, 1512'
      )
      await arrive(1)
      wait(HERO_TURN_FLOOR_MS)
      expect(document.querySelector('.atlas-loading-screen__credit')).toBeNull()
    })

    it('starts the visit again on new pictures, its heroes laid anew — a hero ready before is ready again only once it says so', async () => {
      vi.useFakeTimers()
      const store = drawn()
      await arrive(1)
      act(() => {
        store.getState().picturesDrawn([...PICTURES], FIRST)
      })
      wait(HERO_TURN_FLOOR_MS)
      expect(shown()).toEqual(['loin-800.webp', 'sud-800.webp'])
      await arrive(1)
      wait(HERO_TURN_FLOOR_MS)
      expect(shown()).toEqual(['est-800.webp', 'nord-800.webp'])
    })

    it('measures once how long each hero took to be ready, for the browser’s tools', async () => {
      const measure = vi.spyOn(performance, 'measure').mockImplementation(() => undefined as never)
      drawn()
      await arrive(1)
      await arrive(1)
      expect(measure.mock.calls.map(([name]) => name)).toEqual(['atlas:hero 2'])
    })

    it('composes the first hero itself when the page composed none', () => {
      drawn(null)
      expect(shown()).toEqual(['loin-800.webp', 'sud-800.webp'])
    })

    it('keeps the first hero and the Λ still when the reader asked for less motion, and prepares no other', async () => {
      motion(true)
      vi.useFakeTimers()
      drawn()
      await arrive(0)
      wait(HERO_TURN_FLOOR_MS * 2)
      expect(heroes()).toHaveLength(1)
      expect(shown()).toEqual(['loin-800.webp', 'sud-800.webp'])
      expect(document.querySelector('.atlas-logo')?.className.split(' ')).not.toContain('anime')
    })
  })

  describe('managed errors', () => {
    it('says in the console a fragment that could not be loaded, and takes it off over the backdrop', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      drawn()
      const image = heroes()[0]?.querySelector('img')
      if (image === null || image === undefined) throw new Error('the first hero has no image')
      fireEvent.error(image)
      expect(warn).toHaveBeenCalledOnce()
      expect(warn.mock.calls[0]?.[0]).toContain('« loin »')
      // Taken off, never the browser's broken image over the backdrop.
      expect(shown()).toEqual(['sud-800.webp'])
      expect(document.querySelector('.atlas-loading-screen__pictures')).toBeTruthy()
    })

    it('does not hold the turn on a fragment that failed: its hero is ready without it', async () => {
      vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      vi.useFakeTimers()
      drawn()
      const [est, nord] = [...(heroes()[1]?.querySelectorAll('img') ?? [])]
      if (est === undefined || nord === undefined) throw new Error('the next hero is not laid')
      fireEvent.error(est)
      await act(async () => {
        fireEvent.load(nord)
        await Promise.resolve()
      })
      wait(HERO_TURN_FLOOR_MS)
      expect(shown()).toEqual(['nord-800.webp'])
    })

    it('never says the credit of a portrait that failed: the reader cannot see it (review QUAL-001)', () => {
      vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      drawn({ template: 'portrait-droite', fragments: ['loin', 'durer'] })
      const durer = heroes()[0]?.querySelectorAll('img')[1]
      if (durer === undefined) throw new Error('the portrait has no image')
      fireEvent.error(durer)
      expect(document.querySelector('.atlas-loading-screen__credit')).toBeNull()
    })

    it('stays, the bar gone, when the first map failed — the failure is said over it', () => {
      const store = setup()
      act(() => {
        store.getState().loadingBegan('Lecture du relief…')
        store.getState().loadingEnded()
      })
      expect(screen.getByRole('region', { name: 'Opening the atlas' })).toBeTruthy()
      expect(screen.queryByRole('progressbar')).toBeNull()
    })
  })

  describe('unmanaged errors', () => {
    it('says a fragment the browser could not decode ahead, and lets its hero turn', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      decode = () => Promise.reject(new Error('EncodingError'))
      vi.useFakeTimers()
      drawn()
      await arrive(1)
      expect(warn).toHaveBeenCalledTimes(2)
      wait(HERO_TURN_FLOOR_MS)
      expect(shown()).toEqual(['est-800.webp', 'nord-800.webp'])
    })
  })

  describe('edge cases', () => {
    it('shows its backdrop alone while no picture is drawn — the page held none it could read', () => {
      setup()
      expect(document.querySelector('.atlas-loading-screen__pictures')).toBeTruthy()
      expect(heroes()).toHaveLength(0)
      expect(document.querySelector('.atlas-loading-screen__credit')).toBeNull()
    })

    it('fades out once the atlas is open, then is gone', () => {
      vi.useFakeTimers()
      const store = setup()
      act(() => {
        store.getState().opened()
      })
      const section = document.querySelector('.atlas-loading-screen')
      expect(section?.className.split(' ')).toContain('is-leaving')
      expect(section?.getAttribute('aria-busy')).toBe('false')
      wait(SCREEN_FADE_MS - 1)
      expect(document.querySelector('.atlas-loading-screen')).toBeTruthy()
      wait(1)
      expect(document.querySelector('.atlas-loading-screen')).toBeNull()
    })

    it('is gone at once when the reader asked for less motion', () => {
      motion(true)
      vi.useFakeTimers()
      const store = setup()
      act(() => {
        store.getState().opened()
      })
      wait(0)
      expect(document.querySelector('.atlas-loading-screen')).toBeNull()
    })

    it('has every text in both languages', () => {
      expect(catalogueMismatches(LOADING_SCREEN_MESSAGES)).toEqual([])
    })

    it('is not mounted over a store whose atlas is already open', () => {
      const store = createAtlasStore()
      store.getState().opened()
      setup(store)
      expect(document.querySelector('.atlas-loading-screen')).toBeNull()
    })
  })
})
