import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { catalogueMismatches } from '@europe-historical-atlas/core/i18n/catalogue'
import { createLocaleStore } from '@europe-historical-atlas/core/i18n/localeStore'

import { createAtlasStore, interfaceSideOf } from '../../state/atlasStore'
import { LocaleProvider } from '../LocaleProvider'

import { PICTURE_TURN_MS } from './hooks/usePictureTurn'
import { SCREEN_FADE_MS } from './hooks/useScreenLeaving'
import { LOADING_SCREEN_MESSAGES } from './i18n'
import { LoadingScreen } from './LoadingScreen'

import type { LoadingPicture } from '../../state/atlasStore'

/** Three pictures as the map draws them, the second an artist's work. */
const PICTURES: readonly LoadingPicture[] = [
  {
    id: 'loin',
    avif: 'loin-800.avif 800w, loin-1600.avif 1600w',
    webp: 'loin-800.webp 800w, loin-1600.webp 1600w',
    src: 'loin-800.webp',
    position: '35% 55%',
  },
  {
    id: 'durer',
    avif: 'durer-800.avif 800w',
    webp: 'durer-800.webp 800w',
    src: 'durer-800.webp',
    position: '50% 30%',
    credit: 'Albrecht Dürer, Charlemagne, 1512',
  },
  {
    id: 'sud',
    avif: 'sud-800.avif 800w',
    webp: 'sud-800.webp 800w',
    src: 'sud-800.webp',
    position: '50% 50%',
  },
]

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
 * The pictures laid on the screen, in their order.
 * @returns their elements
 */
function pictures(): HTMLElement[] {
  return [...document.querySelectorAll<HTMLElement>('.atlas-loading-screen__picture')]
}

/**
 * The name of the picture faded in, read from its file.
 * @returns its `src`, or `undefined` when none is
 */
function shownSrc(): string | undefined {
  return document.querySelector('.is-shown img')?.getAttribute('src') ?? undefined
}

beforeEach(() => {
  motion(false)
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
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

    it('lays the pictures drawn, each in two formats, cropped on its focus, the first shown', () => {
      const store = setup()
      act(() => {
        store.getState().picturesDrawn(PICTURES)
      })
      expect(pictures()).toHaveLength(3)
      const first = pictures()[0]
      const sources = [...(first?.querySelectorAll('source') ?? [])]
      expect(sources.map((source) => [source.type, source.getAttribute('srcset')])).toEqual([
        ['image/avif', 'loin-800.avif 800w, loin-1600.avif 1600w'],
        ['image/webp', 'loin-800.webp 800w, loin-1600.webp 1600w'],
      ])
      expect(first?.querySelector('img')?.style.objectPosition).toBe('35% 55%')
      // The first fetched before the others.
      expect(
        pictures().map((picture) => picture.querySelector('img')?.getAttribute('fetchpriority'))
      ).toEqual(['high', 'low', 'low'])
      expect(shownSrc()).toBe('loin-800.webp')
    })
  })

  describe('variants', () => {
    it('fades the next picture in every turn, back to the first after the last', () => {
      vi.useFakeTimers()
      const store = setup()
      act(() => {
        store.getState().picturesDrawn(PICTURES)
      })
      const seen = [shownSrc()]
      for (let turn = 0; turn < 3; turn += 1) {
        act(() => {
          vi.advanceTimersByTime(PICTURE_TURN_MS)
        })
        seen.push(shownSrc())
      }
      expect(seen).toEqual(['loin-800.webp', 'durer-800.webp', 'sud-800.webp', 'loin-800.webp'])
    })

    it('says the credit of the picture shown, and none for a view of the map', () => {
      vi.useFakeTimers()
      const store = setup()
      act(() => {
        store.getState().picturesDrawn(PICTURES)
      })
      expect(document.querySelector('.atlas-loading-screen__credit')).toBeNull()
      act(() => {
        vi.advanceTimersByTime(PICTURE_TURN_MS)
      })
      expect(document.querySelector('.atlas-loading-screen__credit')?.textContent).toBe(
        'Albrecht Dürer, Charlemagne, 1512'
      )
    })

    it('keeps the first picture and the Λ still when the reader asked for less motion', () => {
      motion(true)
      vi.useFakeTimers()
      const store = setup()
      act(() => {
        store.getState().picturesDrawn(PICTURES)
      })
      act(() => {
        vi.advanceTimersByTime(PICTURE_TURN_MS * 2)
      })
      expect(shownSrc()).toBe('loin-800.webp')
      expect(document.querySelector('.atlas-logo')?.className.split(' ')).not.toContain('anime')
    })
  })

  describe('managed errors', () => {
    it('says in the console a picture that could not be loaded, and takes it off over the backdrop', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      const store = setup()
      act(() => {
        store.getState().picturesDrawn(PICTURES)
      })
      const image = pictures()[0]?.querySelector('img')
      if (image === null || image === undefined) throw new Error('the first picture has no image')
      fireEvent.error(image)
      expect(warn).toHaveBeenCalledOnce()
      expect(warn.mock.calls[0]?.[0]).toContain('« loin »')
      // Taken off, never the browser's broken image over the backdrop.
      expect(
        pictures().map((picture) => picture.querySelector('img')?.getAttribute('src'))
      ).toEqual(['durer-800.webp', 'sud-800.webp'])
      expect(document.querySelector('.atlas-loading-screen__pictures')).toBeTruthy()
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

    it('never says the credit of a picture that failed: the reader cannot see it (review QUAL-001)', () => {
      vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      vi.useFakeTimers()
      const store = setup()
      act(() => {
        store.getState().picturesDrawn(PICTURES)
      })
      const durer = pictures()[1]?.querySelector('img')
      if (durer === null || durer === undefined) throw new Error('the second picture has no image')
      fireEvent.error(durer)
      act(() => {
        vi.advanceTimersByTime(PICTURE_TURN_MS)
      })
      expect(document.querySelector('.atlas-loading-screen__credit')).toBeNull()
    })
  })

  // L4: N/A — it reads the store, whose facts are typed; a picture's failure is L3.

  describe('edge cases', () => {
    it('shows its backdrop alone while no picture is drawn — the manifest late or unread', () => {
      setup()
      expect(document.querySelector('.atlas-loading-screen__pictures')).toBeTruthy()
      expect(pictures()).toHaveLength(0)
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
      act(() => {
        vi.advanceTimersByTime(SCREEN_FADE_MS - 1)
      })
      expect(document.querySelector('.atlas-loading-screen')).toBeTruthy()
      act(() => {
        vi.advanceTimersByTime(1)
      })
      expect(document.querySelector('.atlas-loading-screen')).toBeNull()
    })

    it('is gone at once when the reader asked for less motion', () => {
      motion(true)
      vi.useFakeTimers()
      const store = setup()
      act(() => {
        store.getState().opened()
      })
      act(() => {
        vi.advanceTimersByTime(0)
      })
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
