import { act, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { cloneYearDocument } from '@europe-historical-atlas/core/data/yearDocument'

import { createHistoryRelay } from '../../../../canvas/history/historyRelay'
import { openEmptyYear } from '../../../../state/openEmptyYear'
import { createCartographerStore } from '../../../../state/store'
import { UNFRAMED } from '../../../../viewport/viewport'
import { renderInEnglish } from '../../../testing/renderInEnglish'
import { createMapNameStore } from '../../../utils/mapNameSource'
import { importWithoutMap } from '../utils/importWithoutMap'

import { AppBarPanel } from './AppBarPanel'
import { DocBarPanel } from './DocBarPanel'
import { OpenMapAppBar } from './OpenMapAppBar'

/**
 * A store on an empty 1100, unframed.
 * @returns the store
 */
function store() {
  return createCartographerStore({
    edition: { document: openEmptyYear(1100), clone: cloneYearDocument },
    viewport: { viewport: UNFRAMED },
  })
}

const meta = () => document.querySelector('.doc-tab__meta')?.textContent

/** The map open, and its close, as the editor hands them to the document bar. */
const MAP = { mapName: createMapNameStore('1100'), onCloseMap: () => undefined }

describe('top bars, bound', () => {
  describe('happy path', () => {
    // The dev, 2026-11-25 (CARTO-555): the bar writes the application's name alone — the map open is the document tab's.
    it('writes the application’s name alone, never the map open, even after Save as…', () => {
      const mapName = createMapNameStore('1100')
      renderInEnglish(
        <AppBarPanel
          mapName={mapName}
          store={store()}
          history={createHistoryRelay(vi.fn())}
          onResult={vi.fn()}
          onOpen={vi.fn()}
          onSave={vi.fn()}
          onSaveAs={vi.fn()}
          onSaveCopy={vi.fn()}
          onBakeTexture={vi.fn()}
          onOpenImage={vi.fn()}
          onImportTerritories={vi.fn()}
          onNewMap={vi.fn()}
          onCloseMap={vi.fn()}
          onCopy={vi.fn()}
          onPaste={vi.fn()}
          onSelectAll={vi.fn()}
          onCopySheet={vi.fn()}
        />
      )
      expect(document.querySelector('.app-brand')?.textContent).toBe(
        'Europe Historical Atlas Cartographer'
      )
      act(() => {
        mapName.set('1100-essai')
      })
      expect(document.querySelector('.app-brand')?.textContent).not.toContain('1100-essai')
    })

    it('undoes through the canvas’s relay, never the store straight (ARCH-101)', async () => {
      const shared = store()
      const history = createHistoryRelay(vi.fn())
      const answer = vi.fn()
      history.register(answer)
      const undo = vi.spyOn(shared.getState(), 'undo')
      shared.setState({ undoLabel: 'Draw France' })
      renderInEnglish(<DocBarPanel store={shared} history={history} {...MAP} />)

      await userEvent.click(screen.getByRole('button', { name: 'Undo Draw France' }))
      expect(answer).toHaveBeenCalledWith('undo')
      expect(undo).not.toHaveBeenCalled()
    })
  })

  describe('variants', () => {
    it('writes the zoom and follows the view, with no re-render', () => {
      const shared = store()
      const ratio = window.devicePixelRatio
      renderInEnglish(<DocBarPanel store={shared} history={createHistoryRelay(vi.fn())} {...MAP} />)
      expect(meta()).toBe('@ —')
      act(() => {
        shared.getState().setViewport({ scale: 0.48 * ratio, originX: 0, originY: 0 })
      })
      expect(meta()).toBe('@ 48 %')
    })
  })

  describe('managed errors', () => {
    it('warns, and undoes nothing, when no canvas has registered', async () => {
      const shared = store()
      const warn = vi.fn()
      shared.setState({ undoLabel: 'Draw France' })
      renderInEnglish(<DocBarPanel store={shared} history={createHistoryRelay(warn)} {...MAP} />)

      await userEvent.click(screen.getByRole('button', { name: 'Undo Draw France' }))
      expect(warn).toHaveBeenCalledOnce()
    })
  })

  // L4: N/A — bindings; what can throw is the canvas's history, tested in controller.test.ts.

  describe('edge cases', () => {
    it('stops following the view once unmounted', () => {
      const shared = store()
      const { unmount } = renderInEnglish(
        <DocBarPanel store={shared} history={createHistoryRelay(vi.fn())} {...MAP} />
      )
      unmount()
      expect(() => {
        shared.getState().setViewport({ scale: 1, originX: 0, originY: 0 })
      }).not.toThrow()
    })
  })
})

describe('the bar of the map open, with its import (CARTO-736)', () => {
  it('opens « Import territories… » from Territories, and says the import in the status bar', async () => {
    const shared = store()
    shared
      .getState()
      .setCmsTerritories([{ id: 7, name: 'royaume de Hongrie', wikidata: null, kind: 'kingdom' }])
    shared.getState().setCmsTerritoriesOfYear(new Set([7]))
    const onResult = vi.fn()
    const user = userEvent.setup()
    renderInEnglish(
      <OpenMapAppBar
        mapName={createMapNameStore('1100')}
        store={shared}
        history={createHistoryRelay(vi.fn())}
        onResult={onResult}
        onOpen={vi.fn()}
        onSave={vi.fn()}
        onSaveAs={vi.fn()}
        onSaveCopy={vi.fn()}
        onBakeTexture={vi.fn()}
        onOpenImage={vi.fn()}
        onNewMap={vi.fn()}
        onCloseMap={vi.fn()}
        onCopy={vi.fn()}
        onPaste={vi.fn()}
        onSelectAll={vi.fn()}
        onCopySheet={vi.fn()}
      />
    )
    expect(document.querySelector('dialog[open]')).toBeNull()
    await user.click(screen.getByRole('menuitem', { name: 'Territories' }))
    await user.click(screen.getByRole('menuitem', { name: /^Import territories/ }))
    expect(document.querySelector('dialog[open]')).not.toBeNull()
    await user.click(screen.getByRole('button', { name: 'Import' }))
    expect(onResult).toHaveBeenCalledWith('Imported: royaume de Hongrie, without outline')
    expect(shared.getState().document.territories.map(({ name }) => name)).toContain(
      'royaume de Hongrie'
    )
  })

  it('declines the import where no map is open, and says it in the console', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    importWithoutMap()
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('[Cartographer] « Importer des territoires » declined')
    )
    warn.mockRestore()
  })
})
