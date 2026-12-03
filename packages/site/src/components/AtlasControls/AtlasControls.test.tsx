import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { createLocaleStore } from '@europe-historical-atlas/core/i18n/localeStore'
import { LocaleProvider } from '@europe-historical-atlas/ui/components/LocaleProvider'

import { AtlasControls } from './AtlasControls'

import type { Locale } from '@europe-historical-atlas/core/i18n/locale'

/**
 * The section in a language.
 * @param locale - the language
 * @returns the rendering
 */
function renderControls(locale: Locale = 'fr'): ReturnType<typeof render> {
  return render(
    <LocaleProvider store={createLocaleStore(locale)}>
      <AtlasControls />
    </LocaleProvider>
  )
}

describe('AtlasControls', () => {
  describe('happy path', () => {
    it('tells the commands theme by theme, a heading and a paragraph each, no table', () => {
      const { container } = renderControls()
      expect(screen.getByRole('heading', { level: 2, name: 'Les commandes' })).toBeTruthy()
      expect(screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual([
        'La navigation',
        'Un territoire',
        'Un autre siècle',
        'En savoir plus sur un événement',
      ])
      expect(container.querySelectorAll('h3 + p')).toHaveLength(4)
      expect(container.querySelector('table, dl')).toBeNull()
    })
  })

  describe('variants', () => {
    it('writes the keys as the atlas’s keys', () => {
      const { container } = renderControls()
      expect(
        [...container.querySelectorAll('kbd.atlas-kbd')].map((key) => key.textContent)
      ).toEqual(['←', '↑', '→', '↓', '+', '−', 'Page ↑', 'Page ↓', 'Échap'])
    })

    it('speaks English', () => {
      renderControls('en')
      expect(screen.getByRole('heading', { level: 3, name: 'Moving around' })).toBeTruthy()
    })
  })

  describe('managed errors', () => {
    // L3: N/A — the themes' keys are typed against the catalogue.
    it('says the event’s story is still to come, never as if it were there', () => {
      renderControls()
      expect(screen.getByText(/^Chaque icône/).textContent).toContain('Bientôt')
    })
  })

  describe('unmanaged errors', () => {
    it('throws outside a language provider rather than speak a default language', () => {
      expect(() => render(<AtlasControls />)).toThrow()
    })
  })

  describe('edge cases', () => {
    it('never promises a help button the atlas does not have', () => {
      const { container } = renderControls()
      expect(container.textContent).not.toMatch(/bouton \?|le clavier le fait aussi/)
    })
  })
})
