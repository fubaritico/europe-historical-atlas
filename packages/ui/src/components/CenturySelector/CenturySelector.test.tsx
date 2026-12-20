import { act, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { catalogueMismatches } from '@europe-historical-atlas/core/i18n/catalogue'
import { createLocaleStore } from '@europe-historical-atlas/core/i18n/localeStore'

import { createAtlasStore, interfaceSideOf } from '../../state/atlasStore'
// The interface's own sheet, loaded for real (`vitest.config.ts`, `css.include`): its `pointer-events` decide what a
// click reaches.
import '../../styles/interface.css'
import { LocaleProvider } from '../LocaleProvider'

import { CenturySelector } from './CenturySelector'
import { CENTURY_SELECTOR_MESSAGES } from './i18n'

import type { Locale } from '@europe-historical-atlas/core/i18n/locale'

afterEach(() => {
  vi.restoreAllMocks()
})

/**
 * A selector over a store whose map has started.
 * @param years - the years that have a map
 * @param shown - the year laid first
 * @param locale - the page's language
 * @returns the store
 */
function setup(
  years: readonly number[] = [1100, 1200],
  shown: number | null = 1100,
  locale: Locale = 'fr'
) {
  const store = createAtlasStore()
  if (shown !== null) store.getState().started(years, shown)
  render(
    <LocaleProvider store={createLocaleStore(locale)}>
      <CenturySelector side={interfaceSideOf(store)} place="bottom" />
    </LocaleProvider>
  )
  return store
}

/**
 * A store whose map of 1100 is shown, among 1100 and 1200.
 * @returns the store
 */
function started() {
  const store = createAtlasStore()
  store.getState().started([1100, 1200], 1100)
  return store
}

const button = (name: string): HTMLElement => screen.getByRole('button', { name })
const settle = (store: ReturnType<typeof setup>, drawn: number): void => {
  act(() => {
    const request = store.getState().requested
    if (request) store.getState().yearSettled(request.serial, drawn)
  })
}

// s15 — choosing the century (ATLAS-522).
describe('CenturySelector', () => {
  describe('happy path', () => {
    it('reads « ‹ XIᵉ siècle › » over the map of 1100, its year under the name', () => {
      setup()
      const name = button('XIᵉ siècle, carte de 1100')
      expect(name.textContent).toBe('XIᵉ siècle1100')
      expect(button('Siècle précédent')).toBeTruthy()
      expect(button('Siècle suivant')).toBeTruthy()
    })

    it('asks the next century’s map on « › », and reads « XIIᵉ siècle » once it is drawn', async () => {
      const store = setup()
      await userEvent.click(button('Siècle suivant'))
      expect(store.getState().requested?.year).toBe(1200)
      settle(store, 1200)
      expect(button('XIIᵉ siècle, carte de 1200')).toBeTruthy()
    })

    it('opens the list on the name, and asks the century chosen in it', async () => {
      const store = setup()
      await userEvent.click(button('XIᵉ siècle, carte de 1100'))
      const options = screen.getAllByRole('option')
      expect(options).toHaveLength(19)
      await userEvent.click(screen.getByRole('option', { name: 'XIIᵉ siècle, carte de 1200' }))
      expect(store.getState().requested?.year).toBe(1200)
      expect(screen.queryByRole('listbox')).toBeNull()
    })
  })

  describe('variants', () => {
    it.each(['top', 'bottom'] as const)(
      'says where it stands, %s, so the list opens away from that edge (ATLAS-609)',
      async (place) => {
        render(
          <LocaleProvider store={createLocaleStore('fr')}>
            <CenturySelector side={interfaceSideOf(started())} place={place} />
          </LocaleProvider>
        )
        expect(screen.getByRole('group').parentElement?.getAttribute('data-place')).toBe(place)
        await userEvent.click(button('XIᵉ siècle, carte de 1100'))
        const frame = screen.getByRole('listbox').closest('.fr')
        expect(frame?.className).toContain('v-palmette')
        expect(frame?.parentElement?.className).toBe('atlas-century__box')
      }
    )

    it('takes a click on a century inside the interface’s layer, which lets the pointer through (2026-12-01)', async () => {
      const store = started()
      render(
        <div className="atlas-interface">
          <LocaleProvider store={createLocaleStore('fr')}>
            <CenturySelector side={interfaceSideOf(store)} place="bottom" />
          </LocaleProvider>
        </div>
      )
      await userEvent.click(button('XIᵉ siècle, carte de 1100'))
      await userEvent.click(screen.getByRole('option', { name: 'XIIᵉ siècle, carte de 1200' }))
      expect(store.getState().requested?.year).toBe(1200)
    })

    it('sets an ornament on each side of the capsule, hidden from a screen reader (ATLAS-609)', () => {
      const { container } = render(
        <LocaleProvider store={createLocaleStore('fr')}>
          <CenturySelector side={interfaceSideOf(started())} place="bottom" />
        </LocaleProvider>
      )
      const sides = container.querySelectorAll('.atlas-century__capsule > .atlas-century__side')
      expect([...sides].map((side) => side.getAttribute('class'))).toEqual([
        'atlas-century__side l',
        'atlas-century__side r',
      ])
      sides.forEach((side) => {
        expect(side.getAttribute('aria-hidden')).toBe('true')
      })
    })

    it('takes the list back the way it came, out of reach, then away at the end of its way out (ATLAS-609)', async () => {
      const { container } = render(
        <LocaleProvider store={createLocaleStore('fr')}>
          <CenturySelector side={interfaceSideOf(started())} place="top" />
        </LocaleProvider>
      )
      await userEvent.click(button('XIᵉ siècle, carte de 1100'))
      await userEvent.keyboard('{Escape}')
      const box = container.querySelector('.atlas-century__box')
      expect(box?.getAttribute('data-closing')).toBe('true')
      expect(box?.hasAttribute('inert')).toBe(true)
      expect(screen.queryByRole('listbox')).toBeNull()
      // Under jsdom, which has no `AnimationEvent`, React listens to the prefixed name; a browser sends `animationend`.
      if (box) fireEvent(box, new Event('webkitAnimationEnd', { bubbles: true }))
      expect(container.querySelector('.atlas-century__box')).toBeNull()
    })

    it('opens again while the list is on its way out', async () => {
      const { container } = render(
        <LocaleProvider store={createLocaleStore('fr')}>
          <CenturySelector side={interfaceSideOf(started())} place="top" />
        </LocaleProvider>
      )
      await userEvent.click(button('XIᵉ siècle, carte de 1100'))
      await userEvent.keyboard('{Escape}')
      await userEvent.click(button('XIᵉ siècle, carte de 1100'))
      expect(container.querySelector('.atlas-century__box')?.getAttribute('data-closing')).toBe(
        'false'
      )
      expect(screen.getByRole('listbox')).toBeTruthy()
    })

    // The end of the opening animation, or of one inside the frame, must never take an open list away.
    it('keeps an open list at the end of its opening, and after it was opened again on its way out', async () => {
      const { container } = render(
        <LocaleProvider store={createLocaleStore('fr')}>
          <CenturySelector side={interfaceSideOf(started())} place="top" />
        </LocaleProvider>
      )
      const settle = (): void => {
        const box = container.querySelector('.atlas-century__box')
        if (box) fireEvent(box, new Event('webkitAnimationEnd', { bubbles: true }))
      }
      await userEvent.click(button('XIᵉ siècle, carte de 1100'))
      settle()
      expect(screen.getByRole('listbox')).toBeTruthy()
      await userEvent.keyboard('{Escape}')
      await userEvent.click(button('XIᵉ siècle, carte de 1100'))
      settle()
      expect(screen.getByRole('listbox')).toBeTruthy()
    })

    it('goes back on « ‹ »', async () => {
      const store = setup([1100, 1200], 1200)
      await userEvent.click(button('Siècle précédent'))
      expect(store.getState().requested?.year).toBe(1100)
    })

    it('shows the century asked, and says it is busy, while its map loads', async () => {
      setup()
      await userEvent.click(button('Siècle suivant'))
      expect(button('XIIᵉ siècle, carte de 1200')).toBeTruthy()
      expect(screen.getByRole('group').getAttribute('aria-busy')).toBe('true')
    })

    it('speaks English to an English page: « 11th century », « map of 1100 »', () => {
      setup([1100], 1100, 'en')
      expect(button('11th century, map of 1100')).toBeTruthy()
      expect(button('Previous century')).toBeTruthy()
    })

    it('moves a row down and a line back in the two columns, and chooses with ‹enter›, from the keyboard alone', async () => {
      const store = setup()
      button('XIᵉ siècle, carte de 1100').focus()
      await userEvent.keyboard('{Enter}')
      const list = screen.getByRole('listbox')
      expect(document.activeElement).toBe(list)
      // From the XIᵉ, ‹↓› goes a row down to the XIIIᵉ, ‹←› back to the XIIᵉ (lot B, plate 6).
      await userEvent.keyboard('{ArrowDown}{ArrowLeft}{Enter}')
      expect(store.getState().requested?.year).toBe(1200)
      expect(document.activeElement).toBe(button('XIIᵉ siècle, carte de 1200'))
    })
  })

  describe('managed errors', () => {
    it('greys the arrows when only one century has a map, and refuses their press, said', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      const store = setup([1100], 1100)
      expect(button('Siècle précédent').getAttribute('aria-disabled')).toBe('true')
      expect(button('Siècle suivant').getAttribute('aria-disabled')).toBe('true')
      await userEvent.click(button('Siècle suivant'))
      expect(store.getState().requested).toBeNull()
      expect(warn).toHaveBeenCalledOnce()
    })

    // The dev, 2026-11-29: while a map loads, the navigation is off — the name opens no list.
    it('greys the century’s name while a map loads, and opens no list on its press, said', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      const store = setup()
      await userEvent.click(button('Siècle suivant'))
      const name = button('XIIᵉ siècle, carte de 1200')
      expect(name.getAttribute('aria-disabled')).toBe('true')
      await userEvent.click(name)
      expect(screen.queryByRole('listbox')).toBeNull()
      expect(warn).toHaveBeenCalledWith(
        '[atlas] a map is loading: the list of the centuries stays closed'
      )
      settle(store, 1200)
      expect(button('XIIᵉ siècle, carte de 1200').getAttribute('aria-disabled')).toBe('false')
    })

    it('marks a century with no map « à venir », heard as « non disponible », and does nothing on its click', async () => {
      vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      const store = setup()
      await userEvent.click(button('XIᵉ siècle, carte de 1100'))
      const second = screen.getByRole('option', { name: 'IIᵉ siècle, non disponible' })
      expect(second.getAttribute('aria-disabled')).toBe('true')
      expect(second.textContent).toBe('IIᵉ siècleIIᵉà venir')
      await userEvent.click(second)
      expect(store.getState().requested).toBeNull()
      expect(screen.getByRole('listbox')).toBeTruthy()
    })

    it('refuses every choice while a map loads, so two changes never overlap, and says so', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      const store = setup([1000, 1100, 1200], 1100)
      await userEvent.click(button('Siècle suivant'))
      const first = store.getState().requested
      await userEvent.click(button('Siècle précédent'))
      expect(store.getState().requested).toBe(first)
      expect(warn).toHaveBeenCalledOnce()
    })

    it('announces the loading on the press, the century once its map is drawn (reviews A11Y-001)', async () => {
      const store = setup()
      const status = screen.getByRole('status')
      await userEvent.click(button('Siècle suivant'))
      expect(status.textContent).toBe('XIIᵉ siècle, chargement de la carte de 1200')
      settle(store, 1200)
      expect(screen.getByRole('status')).toBe(status)
      expect(status.textContent).toBe('XIIᵉ siècle, carte de 1200')
    })

    it('gives the century still drawn back when its next map fails', async () => {
      const store = setup()
      await userEvent.click(button('Siècle suivant'))
      settle(store, 1100)
      expect(button('XIᵉ siècle, carte de 1100')).toBeTruthy()
      expect(screen.getByRole('status').textContent).toBe('XIᵉ siècle, carte de 1100')
      expect(screen.getByRole('group').getAttribute('aria-busy')).toBe('false')
    })
  })

  describe('unmanaged errors', () => {
    it('has the same values in both languages for every message', () => {
      expect(catalogueMismatches(CENTURY_SELECTOR_MESSAGES)).toEqual([])
    })
  })

  describe('edge cases', () => {
    it('shows nothing before the map has shown its first year', () => {
      setup([], null)
      expect(screen.queryByRole('group')).toBeNull()
    })

    it('closes the list on ‹escape› without the key reaching the map, the focus back on the name', async () => {
      setup()
      const heard = vi.fn()
      window.addEventListener('keydown', heard)
      await userEvent.click(button('XIᵉ siècle, carte de 1100'))
      await userEvent.keyboard('{ArrowUp}{Escape}')
      window.removeEventListener('keydown', heard)
      expect(heard).not.toHaveBeenCalled()
      expect(screen.queryByRole('listbox')).toBeNull()
      expect(document.activeElement).toBe(button('XIᵉ siècle, carte de 1100'))
    })

    it('leaves the focus on an arrow clicked while the list is open, as the map is asked (review A11Y-002)', async () => {
      setup()
      await userEvent.click(button('XIᵉ siècle, carte de 1100'))
      await userEvent.click(button('Siècle suivant'))
      expect(document.activeElement).toBe(button('Siècle suivant'))
    })

    it('keeps the list open on a press inside the selector', async () => {
      setup()
      await userEvent.click(button('XIᵉ siècle, carte de 1100'))
      fireEvent.pointerDown(screen.getByRole('listbox'))
      expect(screen.getByRole('listbox')).toBeTruthy()
    })

    // ATLAS-646: Safari draws the focus ring on a focus given by the code, even after a click — the name wore a
    // rectangle nobody had asked for. The name always takes the focus back (a screen reader's reader keeps their
    // place); after a pointer it is marked quiet, and the stylesheet draws no ring on it.
    it('gives the focus back to the name without its ring when a century is chosen by a click of the pointer', async () => {
      setup()
      await userEvent.click(button('XIᵉ siècle, carte de 1100'))
      await userEvent.click(screen.getByRole('option', { name: 'XIIᵉ siècle, carte de 1200' }))
      const name = button('XIIᵉ siècle, carte de 1200')
      expect([document.activeElement === name, name.hasAttribute('data-quiet-focus')]).toEqual([
        true,
        true,
      ])
    })

    it('gives the focus back to the name with its ring when the choosing click came from the keyboard', async () => {
      setup()
      await userEvent.click(button('XIᵉ siècle, carte de 1100'))
      // A click with no pointer press: what a browser sends for ‹enter› on a focused element.
      fireEvent.click(screen.getByRole('option', { name: 'XIIᵉ siècle, carte de 1200' }), {
        detail: 0,
      })
      const name = button('XIIᵉ siècle, carte de 1200')
      expect([document.activeElement === name, name.hasAttribute('data-quiet-focus')]).toEqual([
        true,
        false,
      ])
    })

    it('closes the list by a pointer’s click on the name, the name focused without its ring', async () => {
      setup()
      await userEvent.click(button('XIᵉ siècle, carte de 1100'))
      await userEvent.click(button('XIᵉ siècle, carte de 1100'))
      const name = button('XIᵉ siècle, carte de 1100')
      expect([document.activeElement === name, name.hasAttribute('data-quiet-focus')]).toEqual([
        true,
        true,
      ])
    })

    it('closes the list on ‹tab› without taking the focus back to the name', async () => {
      setup()
      await userEvent.click(button('XIᵉ siècle, carte de 1100'))
      fireEvent.keyDown(screen.getByRole('listbox'), { key: 'Tab' })
      expect(screen.queryByRole('listbox')).toBeNull()
      expect(document.activeElement).not.toBe(button('XIᵉ siècle, carte de 1100'))
    })

    // Review of PR #8: ‹alt ←› is the browser's Back — kept from the list and from the map, its default kept.
    it('leaves a key held with a modifier to the browser while the list is open', async () => {
      setup()
      await userEvent.click(button('XIᵉ siècle, carte de 1100'))
      const list = screen.getByRole('listbox')
      const active = list.getAttribute('aria-activedescendant')
      const kept = fireEvent.keyDown(list, { key: 'ArrowLeft', altKey: true })
      expect([kept, list.getAttribute('aria-activedescendant')]).toEqual([true, active])
    })

    it('chooses on ‹space› as on ‹enter›', async () => {
      const store = setup()
      await userEvent.click(button('XIᵉ siècle, carte de 1100'))
      await userEvent.keyboard('{ArrowRight} ')
      expect(store.getState().requested?.year).toBe(1200)
    })

    it('keeps every key pressed in the list from the map — the zoom’s ‹page up› too (review A11Y-003)', async () => {
      setup()
      const heard = vi.fn()
      window.addEventListener('keydown', heard)
      await userEvent.click(button('XIᵉ siècle, carte de 1100'))
      await userEvent.keyboard('{PageUp}+')
      window.removeEventListener('keydown', heard)
      expect(heard).not.toHaveBeenCalled()
    })

    it('closes the list on a press outside the selector', async () => {
      setup()
      await userEvent.click(button('XIᵉ siècle, carte de 1100'))
      fireEvent.pointerDown(document.body)
      expect(screen.queryByRole('listbox')).toBeNull()
    })

    it('keeps the keyboard inside the list at both ends', async () => {
      setup()
      await userEvent.click(button('XIᵉ siècle, carte de 1100'))
      await userEvent.keyboard('{Home}{ArrowUp}')
      const list = screen.getByRole('listbox')
      expect(list.getAttribute('aria-activedescendant')).toBe(screen.getAllByRole('option')[0]?.id)
      await userEvent.keyboard('{End}{ArrowRight}')
      expect(list.getAttribute('aria-activedescendant')).toBe(screen.getAllByRole('option')[18]?.id)
    })
  })
})
