import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'

import { catalogueMismatches } from '@europe-historical-atlas/core/i18n/catalogue'
import { createLocaleStore } from '@europe-historical-atlas/core/i18n/localeStore'

import { createAtlasStore, interfaceSideOf } from '../../state/atlasStore'
import { LocaleProvider } from '../LocaleProvider'

import { TIMELINE_MESSAGES } from './i18n'
import { Timeline } from './Timeline'

import type { Locale } from '@europe-historical-atlas/core/i18n/locale'

/**
 * A frieze over a store whose map has started, or not.
 * @param shown - the year laid first; `null` before the map has started
 * @param locale - the page's language
 * @returns the store and what was rendered
 */
function setup(shown: number | null = 1100, locale: Locale = 'fr') {
  const store = createAtlasStore()
  if (shown !== null) store.getState().started([500, 1100, 1200, 1300, 1400], shown)
  const view = render(
    <LocaleProvider store={createLocaleStore(locale)}>
      <Timeline side={interfaceSideOf(store)} />
    </LocaleProvider>
  )
  return { store, view }
}

/**
 * Shows the frieze, hidden at first, from its button.
 * @returns once it is shown
 */
async function openFrieze(): Promise<void> {
  await userEvent.click(screen.getByRole('button', { name: 'voir la frise' }))
}

// How to read these tests: the frieze wired to a real atlas store whose maps are 500, 1100, 1200, 1300 and 1400,
// 1100 on the map; the store's `requested` is what the reader asked. The frieze is hidden at first: a test that slides
// on it shows it first, from its button.
describe('Timeline', () => {
  describe('happy path', () => {
    // The frieze is a region named by the years its ruler spans: 500 to 1500 for the maps 500 … 1400.
    it('shows its box over the maps’ centuries, named for a screen reader', () => {
      setup()
      expect(
        screen.getByRole('region', { name: 'Frise chronologique, de 500 à 1500' })
      ).toBeTruthy()
    })

    // Wired to the store: ‹→› on the cursor asks the map after 1100.
    it('asks the store for the map the reader goes to', async () => {
      const { store } = setup()
      await openFrieze()
      screen.getByRole('slider').focus()
      await userEvent.keyboard('{ArrowRight}')
      expect(store.getState().requested?.year).toBe(1200)
    })
  })

  describe('variants', () => {
    // While 1400 loads, the cursor names 1400 — the map shown is still 1100.
    it('names the map asked while it loads', async () => {
      const { store } = setup()
      await openFrieze()
      screen.getByRole('slider').focus()
      await userEvent.keyboard('{End}')
      expect(screen.getByRole('slider').getAttribute('aria-valuenow')).toBe('1400')
      expect(store.getState().shownYear).toBe(1100)
    })

    // In English, its name is English.
    it('speaks English', () => {
      setup(1100, 'en')
      expect(screen.getByRole('region', { name: 'Timeline, from 500 to 1500' })).toBeTruthy()
    })

    // Every text exists in French and in English.
    it('has every message in both languages', () => {
      expect(catalogueMismatches(TIMELINE_MESSAGES)).toEqual([])
    })

    // Hidden at first: the button alone offers to show it, and the box, kept for its slide, is inert — no key and no
    // screen reader reaches it.
    it('starts hidden, its box inert, the button offering to show it', () => {
      setup()
      const toggle = screen.getByRole('button', { name: 'voir la frise' })
      expect(toggle.getAttribute('aria-expanded')).toBe('false')
      const box = screen.getByRole('region', { name: 'Frise chronologique, de 500 à 1500' })
      expect(box.closest('.atlas-timeline__drawer')?.hasAttribute('inert')).toBe(true)
      expect(toggle.getAttribute('aria-controls')).toBe(box.id)
    })

    // The button astride the top edge shows the frieze and hides it again; it says which it will do.
    it('shows and hides its box from the button astride its top edge', async () => {
      const { view } = setup()
      await openFrieze()
      const toggle = screen.getByRole('button', { name: 'cacher la frise' })
      expect(toggle.getAttribute('aria-expanded')).toBe('true')
      expect(view.container.querySelector('.atlas-timeline__drawer')?.hasAttribute('inert')).toBe(
        false
      )
      // Hidden again: the box inert, the button offering to show it.
      await userEvent.click(toggle)
      expect(
        screen.getByRole('button', { name: 'voir la frise' }).getAttribute('aria-expanded')
      ).toBe('false')
      expect(view.container.querySelector('.atlas-timeline__drawer')?.hasAttribute('inert')).toBe(
        true
      )
    })

    // The box wears the atlas's window frame, its variant « Carrés aux angles ».
    it('dresses its box in the frame « Carrés aux angles »', () => {
      setup()
      const box = screen.getByRole('region', { name: 'Frise chronologique, de 500 à 1500' })
      expect(box.querySelector('.fr.v-carres-aux-angles.k-carres-angle')).not.toBeNull()
    })
  })

  describe('managed errors', () => {
    // Before the map has started there is nothing to slide over: no frieze at all.
    it('shows nothing before the map has shown its first year', () => {
      const { view } = setup(null)
      expect(view.container.querySelector('.atlas-timeline')).toBeNull()
    })
  })

  describe('unmanaged errors', () => {
    // L4: N/A — the frieze reads settled facts of the store; no async work of its own.
    // The ruler is drawing only, hidden from a screen reader; the cursor alone is reached by the keyboard.
    it('keeps the ruler and the cursor apart, the cursor alone reached by the keyboard', () => {
      const { view } = setup()
      expect(
        view.container.querySelector('.atlas-timeline-ruler')?.getAttribute('aria-hidden')
      ).toBe('true')
      expect(screen.getByRole('slider').tabIndex).toBe(0)
    })
  })

  describe('edge cases', () => {
    // When the maps change (1100 and 1200 only), the ruler's span follows: 1100 to 1300.
    it('follows the maps the store is given later', () => {
      const { store } = setup()
      act(() => {
        store.getState().started([1100, 1200], 1100)
      })
      expect(
        screen.getByRole('region', { name: 'Frise chronologique, de 1100 à 1300' })
      ).toBeTruthy()
    })
  })
})
