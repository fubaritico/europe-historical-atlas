import { act, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'

import { cloneYearDocument } from '@europe-historical-atlas/core/data/yearDocument'
import { sharedBorderDocument } from '@europe-historical-atlas/core/editor/documentFixtures'

import { createCartographerStore } from '../../../state/store'
import { UNFRAMED } from '../../../viewport/viewport'
import { renderInEnglish } from '../../testing/renderInEnglish'
import { createDialogueOpener } from '../../utils/dialogueOpener'

import { ImportTerritoriesDialog } from './ImportTerritoriesDialog'

import type { ContentTerritory } from '@europe-historical-atlas/core/data/contentFormat'

// CARTO-736, its criteria: the list of the CMS's records, a box each; tick, import, they are in the map without an
// outline; imported again, never twice — and the chains of vassalage reproduced (the dev, 2026-12-16).

const FRANCE: ContentTerritory = {
  id: 1,
  name: 'royaume de France',
  wikidata: 'Q70972',
  kind: 'kingdom',
}
const TOULOUSE: ContentTerritory = {
  id: 2,
  name: 'comté de Toulouse',
  wikidata: null,
  kind: 'county',
}
const HEPHTALITES: ContentTerritory = { id: 3, name: 'Hephtalites', wikidata: null, kind: 'tribe' }
const GUPTA: ContentTerritory = { id: 4, name: 'Gupta', wikidata: 'Q11774', kind: 'kingdom' }

/**
 * The open dialogue's contents.
 * @returns a query scoped to it
 */
function open() {
  const node = document.querySelector<HTMLElement>('dialog[open]')
  if (node === null) throw new Error('no open dialogue')
  return within(node)
}

/**
 * The dialogue over the shared-border map (France, the Empire), the CMS's records handed to the store, Toulouse
 * under France at the map's year when `chained`; opened.
 * @param chained - whether the CMS holds the link
 * @param present - the records present at the map's year, all four unless said
 * @returns the store, the status bar's sentences and the user
 */
function mounted(chained = true, present: readonly number[] = [1, 2, 3, 4]) {
  const store = createCartographerStore({
    edition: { document: sharedBorderDocument(), clone: cloneYearDocument },
    viewport: { viewport: UNFRAMED },
  })
  store.getState().setCmsTerritories([FRANCE, TOULOUSE, HEPHTALITES, GUPTA])
  store.getState().setTerritorySuzerains(new Map(chained ? [[2, [1]]] : []))
  store.getState().setCmsTerritoriesOfYear(new Set(present))
  const picker = createDialogueOpener()
  const said: string[] = []
  renderInEnglish(
    <ImportTerritoriesDialog picker={picker} store={store} say={(message) => said.push(message)} />
  )
  act(() => {
    picker.open()
  })
  return { store, said, picker, user: userEvent.setup() }
}

/**
 * Each box of the dialogue: its label, whether it is ticked, whether it is greyed.
 * @returns the boxes, in the list's order
 */
function boxes(): [string, boolean, boolean][] {
  return open()
    .getAllByRole('checkbox')
    .map((box) => {
      const input = box as HTMLInputElement
      return [input.labels?.[0]?.textContent ?? '', input.checked, input.disabled]
    })
}

/**
 * Whether a box shows the mixed state: ticked, with some vassal below unticked.
 * @param label - the box's label
 * @returns its `indeterminate`
 */
function mixed(label: string): boolean {
  return open().getByLabelText<HTMLInputElement>(label).indeterminate
}

describe('ImportTerritoriesDialog', () => {
  describe('contested', () => {
    it('names both suzerains of a territory the sources divide (REPO-765)', () => {
      const { store } = mounted()
      act(() => {
        store.getState().setTerritorySuzerains(new Map([[3, [1, 4]]]))
      })
      expect(boxes().map(([label]) => label)).toContain(
        'Hephtalites — two suzerains by the sources: royaume de France · Gupta'
      )
    })

    it('shows a suzerain the export does not list by its number, in the reader’s language', () => {
      const { store } = mounted()
      act(() => {
        store.getState().setTerritorySuzerains(new Map([[3, [1, 99]]]))
      })
      expect(boxes().map(([label]) => label)).toContain(
        'Hephtalites — two suzerains by the sources: royaume de France · territory no. 99'
      )
    })
  })

  describe('happy path', () => {
    it('lists the territories of the map’s year as their chains, a box each, all ticked', () => {
      mounted()
      expect(boxes()).toEqual([
        ['Gupta', true, false],
        ['Hephtalites', true, false],
        ['royaume de France', true, false],
        ['comté de Toulouse', true, false],
      ])
    })

    it('imports the ticked ones under their suzerain, one step, no outline, and says it', async () => {
      const { store, said, user } = mounted()
      await user.click(open().getByLabelText('Gupta'))
      await user.click(open().getByLabelText('Hephtalites'))
      expect(
        boxes()
          .filter(([, ticked]) => ticked)
          .map(([label]) => label)
      ).toEqual(['royaume de France', 'comté de Toulouse'])
      await user.click(open().getByRole('button', { name: 'Import' }))

      const { territories, claims } = store.getState().document
      const france = territories.find(({ name }) => name === 'royaume de France')
      const toulouse = territories.find(({ name }) => name === 'comté de Toulouse')
      expect([france?.cmsId, france?.rank, france?.wikidata]).toEqual([1, 'kingdom', 'Q70972'])
      expect(toulouse?.suzerain).toBe(france?.id)
      expect(claims.some(({ territory }) => territory === toulouse?.id)).toBe(false)
      expect(said).toEqual(['Imported: 2 territories, without outline'])
      expect(store.getState().undoLabel).toBe('Import 2 territories')
      expect(document.querySelector('dialog[open]')).toBeNull()
    })
  })

  describe('variants', () => {
    it('keeps, for a search, the territory named and its chain', async () => {
      const { user } = mounted()
      await user.type(open().getByLabelText('Search a territory'), 'toulouse')
      expect(boxes().map(([label]) => label)).toEqual(['royaume de France', 'comté de Toulouse'])
    })

    it('says the list is flat when the CMS holds no link at the map’s year', () => {
      mounted(false)
      expect(
        open().getByText('The CMS holds no link of vassalage for 1100: the list is flat.')
      ).toBeTruthy()
    })

    it('lists no territory absent from the map’s year — no people of 500 on a map of 1400', () => {
      mounted(true, [1, 2])
      expect(boxes().map(([label]) => label)).toEqual(['royaume de France', 'comté de Toulouse'])
    })

    it('shows a suzerain mixed when one of its vassals is unticked, and ticks them all again from there', async () => {
      const { user } = mounted()
      await user.click(open().getByLabelText('comté de Toulouse'))
      expect([mixed('royaume de France'), mixed('comté de Toulouse')]).toEqual([true, false])
      await user.click(open().getByLabelText('royaume de France'))
      expect(mixed('royaume de France')).toBe(false)
      expect(boxes().filter(([, ticked]) => ticked)).toHaveLength(4)
    })
  })

  describe('managed errors', () => {
    it('ticks and greys what the map has already, and never imports it twice', async () => {
      const { store, picker, user } = mounted()
      await user.click(open().getByLabelText('Hephtalites'))
      await user.click(open().getByLabelText('royaume de France'))
      await user.click(open().getByRole('button', { name: 'Import' }))
      const count = store.getState().document.territories.length
      act(() => {
        picker.open()
      })
      expect(boxes()[0]).toEqual(['Gupta — already in the map', true, true])
      await user.click(open().getByLabelText('royaume de France'))
      await user.click(open().getByRole('button', { name: 'Import' }))
      expect(store.getState().document.territories.length).toBe(count + 1)
      expect(
        store.getState().document.territories.filter(({ name }) => name === 'Gupta')
      ).toHaveLength(1)
    })

    it('offers no import while nothing is ticked', async () => {
      const { user } = mounted()
      for (const label of ['Gupta', 'Hephtalites', 'royaume de France'])
        await user.click(open().getByLabelText(label))
      expect(open().getByRole<HTMLButtonElement>('button', { name: 'Import' }).disabled).toBe(true)
    })
  })

  // L4: N/A — what the dialogue reads is the store's, filled from an export already checked.

  describe('edge cases', () => {
    it('unticks the vassals with their suzerain', async () => {
      const { user } = mounted()
      await user.click(open().getByLabelText('royaume de France'))
      expect(
        boxes()
          .filter(([, ticked]) => ticked)
          .map(([label]) => label)
      ).toEqual(['Gupta', 'Hephtalites'])
    })
  })
})
