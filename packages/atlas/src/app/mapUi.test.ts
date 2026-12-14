// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'

import { createTranslator } from '@europe-historical-atlas/core/i18n/catalogue'

import { ATLAS_MESSAGES } from '../i18n'

import { createMapUi } from './mapUi'

/** Mount an interface into a fresh host, its progress and its opening stand-ins. */
function mount(isDisposed: () => boolean = () => false) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const progress = { begin: vi.fn(), report: vi.fn(), end: vi.fn() }
  const opened = vi.fn()
  const ui = createMapUi({
    host,
    isDisposed,
    translate: createTranslator(ATLAS_MESSAGES, 'fr'),
    progress,
    opened,
  })
  return { host, ui, progress, opened }
}

describe('createMapUi — its words', () => {
  it('names the dismiss button in the reader’s language', () => {
    const { host, ui } = mount()
    ui.reportAssetFailure('rivers', new Error('offline'))
    expect(host.querySelector('button')?.getAttribute('aria-label')).toBe('Fermer')
    ui.dispose()
  })

  // The one message that must always show: an error nothing anticipated, heard on the window.
  it('heads an unexpected error with the catalogue’s sentence', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const { host, ui } = mount()
    window.dispatchEvent(new ErrorEvent('error', { error: new Error('boom') }))
    expect(host.textContent).toContain(
      'Une erreur inattendue s’est produite. La carte peut être incomplète.'
    )
    ui.dispose()
  })
})

afterEach(() => {
  document.body.innerHTML = ''
  vi.restoreAllMocks()
})

/** How many elements carry a given ARIA role. */
const withRole = (host: HTMLElement, role: string): number =>
  host.querySelectorAll(`[role="${role}"]`).length

/** How many degraded notices are posted — the loading screen's progress is the interface's, not here. */
const degradedNotices = (host: HTMLElement): number => withRole(host, 'status')

describe('createMapUi', () => {
  describe('happy path', () => {
    it('mounts the notice board alone: the loading screen is the interface’s (ATLAS-523)', () => {
      const { host } = mount()
      expect(host.children).toHaveLength(1)
    })

    it('hands the compute the progress it was given, which the store reads', () => {
      const { ui, progress } = mount()
      ui.progress.begin('Chargement…')
      ui.progress.report(0.5)
      expect(progress.begin).toHaveBeenCalledWith('Chargement…')
      expect(progress.report).toHaveBeenCalledWith(0.5)
    })
  })

  describe('variants', () => {
    it('says the atlas open when the loading screen is to go, as often as it is asked', () => {
      const { ui, opened } = mount()
      ui.dismissLoadingScreen()
      ui.dismissLoadingScreen()
      expect(opened).toHaveBeenCalledTimes(2)
    })

    it('tells a degraded failure over a working map, without interrupting', () => {
      vi.spyOn(console, 'error').mockImplementation(() => undefined)
      const { host, ui } = mount()
      ui.reportAssetFailure('rivers', new Error('404'))
      expect(degradedNotices(host)).toBe(1)
    })

    it('interrupts for a blocking failure', () => {
      // `alert` on a missing map, `status` on a missing river — the severity is declared per asset in
      // assetMessages, never inferred from how the load failed.
      vi.spyOn(console, 'error').mockImplementation(() => undefined)
      const { host, ui } = mount()
      ui.reportAssetFailure('heightmap', new Error('404'))
      expect(withRole(host, 'alert')).toBe(1)
    })
  })

  // ATLAS-638, the dev, 2026-12-05: a generated map that is not up to date is told on screen, the map shown all the same.
  describe('a generated map not up to date', () => {
    it('tells it over the working map, in the reader’s language, with what to do — and lets the reader close it', () => {
      const { host, ui, progress } = mount()
      ui.reportStaleMap(1200)
      expect(host.querySelector('[role="status"]')?.textContent).toContain(
        'La carte générée de 1200 n’est pas à jour.'
      )
      expect(host.textContent).toContain('Régénérez la carte')
      // Its second sentence is the catalogue's, in the reader's language: not said English (review A11Y-001).
      expect(
        [...host.querySelectorAll('p')].find((p) => p.textContent.includes('Régénérez'))?.lang
      ).toBe('')
      expect(host.querySelector('button')).not.toBeNull()
      // The map works: the bar is not ended, nothing is interrupted.
      expect([host.querySelector('[role="alert"]'), progress.end.mock.calls.length]).toEqual([
        null,
        0,
      ])
      ui.dispose()
    })

    it('says it once for a year told twice', () => {
      const { host, ui } = mount()
      ui.reportStaleMap(1200)
      ui.reportStaleMap(1200)
      expect(host.querySelectorAll('[role="status"]').length).toBe(1)
      ui.dispose()
    })

    it('posts nothing once the app is gone', () => {
      const { host, ui } = mount(() => true)
      ui.reportStaleMap(1200)
      expect(host.querySelector('[role="status"]')).toBeNull()
      ui.dispose()
    })
  })

  // The dev, 2026-12-14: tiles given up after their tries are told on screen, the map — coarser there — kept.
  describe('tiles of a map given up', () => {
    it('tells it politely over the working map, the year in the title, with what to do', () => {
      const { host, ui, progress } = mount()
      ui.reportTileFailure(1400)
      expect(host.querySelector('[role="status"]')?.textContent).toContain(
        'Une partie de la carte de 1400 n’a pas pu être chargée.'
      )
      expect(host.textContent).toContain('Rechargez la page')
      expect([host.querySelector('[role="alert"]'), progress.end.mock.calls.length]).toEqual([
        null,
        0,
      ])
      ui.dispose()
    })

    it('posts nothing once the app is gone', () => {
      const { host, ui } = mount(() => true)
      ui.reportTileFailure(1400)
      expect(host.querySelector('[role="status"]')).toBeNull()
      ui.dispose()
    })
  })

  describe('managed errors', () => {
    it('keeps the console line for whoever is looking at one', () => {
      const spy = vi.spyOn(console, 'error').mockImplementation(() => undefined)
      const { ui } = mount()
      const error = new Error('404')
      ui.reportAssetFailure('rivers', error)
      expect(spy).toHaveBeenCalledWith('asset rivers failed', error)
    })

    it('ends the progress bar on a blocking failure, the loading screen staying up over it', () => {
      vi.spyOn(console, 'error').mockImplementation(() => undefined)
      const { ui, progress, opened } = mount()
      ui.reportAssetFailure('heightmap', new Error('404'))
      expect(progress.end).toHaveBeenCalledOnce()
      expect(opened).not.toHaveBeenCalled()
    })

    it('leaves the progress bar running on a degraded one', () => {
      // The map is still coming; hiding the bar would say otherwise.
      vi.spyOn(console, 'error').mockImplementation(() => undefined)
      const { ui, progress } = mount()
      ui.reportAssetFailure('rivers', new Error('404'))
      expect(progress.end).not.toHaveBeenCalled()
    })
  })

  describe('unmanaged errors', () => {
    it('logs but posts nothing once the app is gone', () => {
      // A load abandoned mid-flight must not put a panel onto a page that has been torn down.
      const spy = vi.spyOn(console, 'error').mockImplementation(() => undefined)
      const { host, ui } = mount(() => true)
      ui.reportAssetFailure('rivers', new Error('404'))
      expect(spy).toHaveBeenCalled()
      expect(degradedNotices(host)).toBe(0)
    })

    it('reports something a reader can read even for a thrown non-error', () => {
      vi.spyOn(console, 'error').mockImplementation(() => undefined)
      const { host, ui } = mount()
      ui.reportAssetFailure('rivers', 'just a string')
      expect(host.textContent.length).toBeGreaterThan(0)
    })
  })

  describe('edge cases', () => {
    it('unmounts everything it mounted', () => {
      const { host, ui } = mount()
      ui.dispose()
      expect(host.children).toHaveLength(0)
    })

    it('replaces rather than stacks a repeated failure, so it does not nag', () => {
      vi.spyOn(console, 'error').mockImplementation(() => undefined)
      const { host, ui } = mount()
      ui.reportAssetFailure('rivers', new Error('404'))
      ui.reportAssetFailure('rivers', new Error('404'))
      expect(degradedNotices(host)).toBe(1)
    })
  })
})
