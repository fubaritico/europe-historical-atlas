import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { StrictMode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { catalogueMismatches } from '@europe-historical-atlas/core/i18n/catalogue'
import { createLocaleStore } from '@europe-historical-atlas/core/i18n/localeStore'

import { AnchorLink } from '../AnchorLink'
import { LocaleProvider } from '../LocaleProvider'

import { SITE_NAV_MESSAGES } from './i18n'
import { SiteNav } from './SiteNav'

import type { SiteLinkProps, SitePage } from './sitePages'
import type { Locale } from '@europe-historical-atlas/core/i18n/locale'

/**
 * The bar in a language, its links plain.
 * @param current - the page the reader is on
 * @param locale - the language
 * @returns the rendering
 */
function renderBar(
  current: SitePage = 'atlas',
  locale: Locale = 'fr',
  veil = false
): ReturnType<typeof render> {
  return render(
    <LocaleProvider store={createLocaleStore(locale)}>
      <SiteNav current={current} link={AnchorLink} veil={veil} />
    </LocaleProvider>
  )
}

/** What the window's width tells the menu when it crosses the folded bar's (`matchMedia`, absent from jsdom). */
const widthListeners = new Set<(event: MediaQueryListEvent) => void>()

/** The window folded, as on a phone: the menu's world in these tests. */
function foldedWindow(query: string): Pick<MediaQueryList, 'matches' | 'media'> & {
  addEventListener: (type: 'change', listener: (event: MediaQueryListEvent) => void) => void
  removeEventListener: (type: 'change', listener: (event: MediaQueryListEvent) => void) => void
} {
  return {
    matches: true,
    media: query,
    addEventListener: (_type, listener) => {
      widthListeners.add(listener)
    },
    removeEventListener: (_type, listener) => {
      widthListeners.delete(listener)
    },
  }
}

/** The window widened past the folded bar: every listener told so. */
function unfold(): void {
  act(() => {
    for (const listener of [...widthListeners]) {
      listener({ matches: false } as MediaQueryListEvent)
    }
  })
}

beforeEach(() => {
  vi.stubGlobal('matchMedia', foldedWindow)
})

afterEach(() => {
  vi.unstubAllGlobals()
  widthListeners.clear()
})

/**
 * The menu's box, open or not.
 * @param container - the rendering's container
 * @returns the box
 */
function menuOf(container: HTMLElement): HTMLElement {
  const menu = container.querySelector<HTMLElement>('.atlas-site__menu')
  if (menu === null) throw new Error('the bar has no menu')
  return menu
}

/**
 * The bar with its menu opened by a click on the Λ.
 * @param current - the page the reader is on
 * @returns the rendering and its user
 */
async function openMenu(
  current: SitePage = 'atlas'
): Promise<ReturnType<typeof render> & { user: ReturnType<typeof userEvent.setup> }> {
  const user = userEvent.setup()
  const rendering = renderBar(current)
  await user.click(screen.getByRole('button', { name: 'Menu du site' }))
  return { ...rendering, user }
}

/**
 * A link that says it is the one it was handed — a router's stands in its place on the site.
 * @param props - what the bar hands a link
 * @returns the stand-in
 */
function MarkedLink({ children, ...rest }: Readonly<SiteLinkProps>) {
  // Render
  return (
    <a data-made-by="the application" {...rest}>
      {children}
    </a>
  )
}

describe('SiteNav', () => {
  describe('happy path', () => {
    it('is the site’s navigation: the atlas’s name, its four pages and its three networks', () => {
      renderBar()
      const bar = screen.getByRole('navigation', { name: 'Site' })
      // The menu's head writes the name too, inside its brand hidden from a screen reader: the bar's is the one read.
      const read = within(bar)
        .getAllByText('Europe Historical Atlas')
        .filter((name) => name.closest('[aria-hidden="true"]') === null)
      expect(read).toHaveLength(1)
      expect(
        within(bar)
          .getAllByRole('listitem')
          .map((item) => item.textContent)
      ).toEqual(['Atlas', 'Sources', 'Contribuer', 'À propos', '', '', ''])
      const networks = within(bar).getByRole('list', { name: 'Réseaux sociaux' })
      expect(
        within(networks)
          .getAllByRole('img')
          .map((button) => button.getAttribute('aria-label'))
      ).toEqual(['Facebook', 'X (Twitter)', 'Instagram'])
    })
  })

  describe('variants', () => {
    it.each(['atlas', 'sources', 'contribute', 'about'] as const)(
      'marks the page « %s » as the one the reader is on',
      (page) => {
        const { container } = renderBar(page)
        const current = container.querySelectorAll('.atlas-site__pages [aria-current="page"]')
        expect(current).toHaveLength(1)
        const expected = {
          atlas: 'Atlas',
          sources: 'Sources',
          contribute: 'Contribuer',
          about: 'À propos',
        }[page]
        expect(current[0]?.textContent).toBe(expected)
      }
    )

    it('speaks English', () => {
      const { container } = renderBar('about', 'en')
      expect(container.querySelector('.atlas-site__pages [aria-current="page"]')?.textContent).toBe(
        'About'
      )
      expect(screen.getByRole('button', { name: 'Site menu' })).toBeTruthy()
      expect(screen.getByRole('list', { name: 'Social networks' })).toBeTruthy()
    })

    it('links each page to its path: Atlas to the page that presents the map, not the map', () => {
      renderBar()
      const bar = screen.getByRole('navigation', { name: 'Site' })
      expect(
        within(bar)
          .getAllByRole('link')
          .map((link) => [link.textContent, link.getAttribute('href')])
      ).toEqual([
        ['Atlas', '/'],
        ['Sources', '/sources'],
        ['Contribuer', '/contribuer'],
        ['À propos', '/a-propos'],
      ])
    })

    it('makes every page’s link with the link it is handed', () => {
      const { container } = render(
        <LocaleProvider store={createLocaleStore('fr')}>
          <SiteNav current="sources" link={MarkedLink} />
        </LocaleProvider>
      )
      const links = container.querySelectorAll('.atlas-site__pages a')
      expect(links).toHaveLength(4)
      links.forEach((link) => {
        expect(link.getAttribute('data-made-by')).toBe('the application')
      })
      expect(screen.getByRole('link', { name: 'Sources' }).getAttribute('aria-current')).toBe(
        'page'
      )
    })

    it('writes the drawn name with lot B’s « λ » for a sighted reader, hidden from a screen reader', () => {
      const { container } = renderBar()
      const drawn = container.querySelector('.atlas-site__name [aria-hidden="true"]')
      expect(drawn?.textContent).toBe('Europe Historicλl λtlλs')
    })
  })

  describe('managed errors', () => {
    it('has the same messages in French and English', () => {
      expect(catalogueMismatches(SITE_NAV_MESSAGES)).toEqual([])
    })
  })

  describe('the folded bar’s menu', () => {
    describe('happy path', () => {
      it('opens on the Λ, says it is open, and gives its first page the focus', async () => {
        const { container } = await openMenu()
        const toggle = screen.getByRole('button', { name: 'Menu du site' })
        const menu = menuOf(container)
        expect(toggle.getAttribute('aria-expanded')).toBe('true')
        expect(toggle.getAttribute('aria-controls')).toBe(menu.id)
        expect(menu.getAttribute('data-open')).toBe('true')
        expect(menu.hasAttribute('inert')).toBe(false)
        expect(menu.querySelector('section.fr.v-entrelacs.k-carres-double')).not.toBeNull()
        expect(document.activeElement?.textContent).toBe('Atlasvous êtes ici')
      })

      it('lists the four pages, the name, the × and the networks', async () => {
        const { container } = await openMenu('sources')
        const menu = within(menuOf(container))
        expect(menu.getAllByRole('link').map((link) => link.getAttribute('href'))).toEqual([
          '/',
          '/sources',
          '/contribuer',
          '/a-propos',
        ])
        expect(menu.getByRole('button', { name: 'Fermer le menu' })).toBeTruthy()
        expect(menu.getByText('Suivre l’atlas')).toBeTruthy()
        expect(
          within(menu.getByRole('list', { name: 'Réseaux sociaux' }))
            .getAllByRole('img')
            .map((button) => button.getAttribute('aria-label'))
        ).toEqual(['Facebook', 'X (Twitter)', 'Instagram'])
      })
    })

    describe('variants', () => {
      it('marks the page the reader is on, « vous êtes ici » drawn only', async () => {
        const { container } = await openMenu('about')
        const current = menuOf(container).querySelector('[aria-current="page"]')
        expect(current?.getAttribute('href')).toBe('/a-propos')
        const here = current?.querySelector('.atlas-site__here')
        expect(here?.textContent).toBe('vous êtes ici')
        expect(here?.getAttribute('aria-hidden')).toBe('true')
      })

      it('marks no page on a page that is none of the three', async () => {
        const user = userEvent.setup()
        const { container } = render(
          <LocaleProvider store={createLocaleStore('fr')}>
            <SiteNav current={null} link={AnchorLink} />
          </LocaleProvider>
        )
        await user.click(screen.getByRole('button', { name: 'Menu du site' }))
        expect(menuOf(container).querySelector('[aria-current]')).toBeNull()
        expect(menuOf(container).querySelector('.atlas-site__here')).toBeNull()
      })

      it('closes on its ×, and gives the Λ the focus back', async () => {
        const { container, user } = await openMenu()
        await user.click(screen.getByRole('button', { name: 'Fermer le menu' }))
        const toggle = screen.getByRole('button', { name: 'Menu du site' })
        expect(menuOf(container).getAttribute('data-open')).toBe('false')
        expect(toggle.getAttribute('aria-expanded')).toBe('false')
        expect(document.activeElement).toBe(toggle)
      })

      it('closes on Escape, gives the Λ the focus back, and keeps the key from the map', async () => {
        const { container, user } = await openMenu()
        const map = vi.fn()
        window.addEventListener('keydown', map)
        try {
          await user.keyboard('{Escape}')
        } finally {
          window.removeEventListener('keydown', map)
        }
        expect(menuOf(container).getAttribute('data-open')).toBe('false')
        expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Menu du site' }))
        expect(map).not.toHaveBeenCalled()
      })

      it('closes when a page is chosen, the focus left where the page puts it', async () => {
        const { container, user } = await openMenu()
        const sources = within(menuOf(container)).getByRole('link', { name: 'Sources' })
        sources.addEventListener('click', (event) => {
          event.preventDefault()
        })
        await user.click(sources)
        expect(menuOf(container).getAttribute('data-open')).toBe('false')
        expect(document.activeElement).not.toBe(
          screen.getByRole('button', { name: 'Menu du site' })
        )
      })

      it('closes on a press outside it — the veil, the map, the page', async () => {
        const { container, user } = await openMenu()
        await user.click(document.body)
        expect(menuOf(container).getAttribute('data-open')).toBe('false')
      })

      it('stays open on a press inside it, off its links and its ×', async () => {
        const { container, user } = await openMenu()
        await user.click(within(menuOf(container)).getByText('Suivre l’atlas'))
        expect(menuOf(container).getAttribute('data-open')).toBe('true')
      })

      it('closes on a press on the veil', async () => {
        const user = userEvent.setup()
        const { container } = renderBar('atlas', 'fr', true)
        await user.click(screen.getByRole('button', { name: 'Menu du site' }))
        const veil = container.querySelector('.atlas-site__veil')
        if (veil === null) throw new Error('the bar has no veil')
        await user.click(veil)
        expect(menuOf(container).getAttribute('data-open')).toBe('false')
      })

      it('closes when the window widens past the folded bar, the hidden Λ not given the focus', async () => {
        const { container } = await openMenu()
        unfold()
        const toggle = screen.getByRole('button', { name: 'Menu du site' })
        expect(menuOf(container).getAttribute('data-open')).toBe('false')
        expect(toggle.getAttribute('aria-expanded')).toBe('false')
        expect(document.activeElement).not.toBe(toggle)
      })

      it('closes when the focus leaves it', async () => {
        const { container } = await openMenu()
        const outside = document.createElement('button')
        document.body.append(outside)
        try {
          act(() => {
            outside.focus()
          })
          expect(menuOf(container).getAttribute('data-open')).toBe('false')
        } finally {
          outside.remove()
        }
      })

      it('lays a veil only when the application asks for one, shown while the menu is open', async () => {
        const user = userEvent.setup()
        const without = renderBar()
        expect(without.container.querySelector('.atlas-site__veil')).toBeNull()
        without.unmount()
        const { container } = renderBar('atlas', 'fr', true)
        const veil = container.querySelector('.atlas-site__veil')
        expect(veil?.getAttribute('data-open')).toBe('false')
        expect(veil?.getAttribute('aria-hidden')).toBe('true')
        await user.click(screen.getByRole('button', { name: 'Menu du site' }))
        expect(veil?.getAttribute('data-open')).toBe('true')
      })

      it('speaks English', async () => {
        const user = userEvent.setup()
        const { container } = renderBar('about', 'en')
        await user.click(screen.getByRole('button', { name: 'Site menu' }))
        const menu = within(menuOf(container))
        expect(menu.getByRole('button', { name: 'Close the menu' })).toBeTruthy()
        expect(menu.getByText('Follow the atlas')).toBeTruthy()
        expect(menu.getByText('you are here')).toBeTruthy()
      })
    })

    // L3: N/A — the menu refuses nothing: every gesture opens or closes it.
    // L4: N/A — no value from outside: one page among three, typed, and the application's link.

    describe('edge cases', () => {
      it('is closed, hidden and inert before any touch, so no page of it takes the focus', () => {
        const { container } = renderBar()
        const menu = menuOf(container)
        expect(menu.getAttribute('data-open')).toBe('false')
        expect(menu.hasAttribute('inert')).toBe(true)
        expect(menu.getAttribute('aria-hidden')).toBe('true')
        expect(
          screen.getByRole('button', { name: 'Menu du site' }).getAttribute('aria-expanded')
        ).toBe('false')
      })

      it('opens again after it was closed', async () => {
        const { container, user } = await openMenu()
        await user.keyboard('{Escape}')
        await user.click(screen.getByRole('button', { name: 'Menu du site' }))
        expect(menuOf(container).getAttribute('data-open')).toBe('true')
        expect(document.activeElement?.textContent).toBe('Atlasvous êtes ici')
      })

      it('lets Escape go to the map once it is closed', async () => {
        const user = userEvent.setup()
        renderBar()
        const map = vi.fn()
        window.addEventListener('keydown', map)
        try {
          await user.keyboard('{Escape}')
        } finally {
          window.removeEventListener('keydown', map)
        }
        expect(map).toHaveBeenCalledTimes(1)
      })

      it('leaves nothing listening once unmounted open', async () => {
        const { unmount } = await openMenu()
        expect(widthListeners.size).toBe(1)
        unmount()
        expect(widthListeners.size).toBe(0)
        const map = vi.fn()
        window.addEventListener('keydown', map)
        try {
          await userEvent.setup().keyboard('{Escape}')
        } finally {
          window.removeEventListener('keydown', map)
        }
        expect(map).toHaveBeenCalledTimes(1)
      })

      it('opens once under StrictMode’s doubled effects', async () => {
        const user = userEvent.setup()
        const { container } = render(
          <StrictMode>
            <LocaleProvider store={createLocaleStore('fr')}>
              <SiteNav current="atlas" link={AnchorLink} />
            </LocaleProvider>
          </StrictMode>
        )
        await user.click(screen.getByRole('button', { name: 'Menu du site' }))
        expect(menuOf(container).getAttribute('data-open')).toBe('true')
        await user.keyboard('{Escape}')
        expect(menuOf(container).getAttribute('data-open')).toBe('false')
      })
    })
  })

  // L4: N/A — the bar takes one page among three, typed; no value from outside.
})
