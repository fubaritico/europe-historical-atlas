import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { cloneYearDocument } from '@europe-historical-atlas/core/data/yearDocument'

import { openEmptyYear } from '../../../state/openEmptyYear'
import { createCartographerStore } from '../../../state/store'
import { UNFRAMED } from '../../../viewport/viewport'
import { renderInEnglish } from '../../testing/renderInEnglish'
import { CmsChannelContext } from '../../utils/cmsChannel'

import { SyncTerritoryDialog } from './SyncTerritoryDialog'

import type { CmsSyncPort } from '../../../persistence/cmsSync'
import type { CmsTerritoryPort } from '../../../persistence/cmsTerritory'
import type { Report } from '../../../persistence/notice'
import type { WikidataSource } from '../../../wikidata/wikidataSource'
import type { CmsChannel } from '../../utils/cmsChannel'
import type { SyncTerritory } from '@europe-historical-atlas/core/data/territorySync'
import type { YearTerritory } from '@europe-historical-atlas/core/data/yearFormat'
import type { ReactNode } from 'react'

/** Wikidata knowing nothing. */
const WIKIDATA: WikidataSource = {
  read: () => Promise.resolve({ found: new Map(), unknown: [] }),
}

/** The Kingdom of France on the map, tied to its record. */
const FRANCE: YearTerritory = {
  id: 'france',
  name: 'Kingdom of France',
  rank: 'kingdom',
  status: null,
  suzerain: null,
  existsFrom: null,
  existsTo: null,
  colour: null,
  wikidata: 'Q70972',
  cmsId: 1,
}

/** The Duchy of Aquitaine on the map: named, no dates, under France. */
const AQUITAINE: YearTerritory = {
  ...FRANCE,
  id: 'aquitaine',
  name: 'Duchy of Aquitaine',
  rank: 'duchy',
  suzerain: 'france',
  wikidata: 'Q209065',
  cmsId: 9,
}

/** Aquitaine in the CMS, its dates read in the books. */
const CMS_AQUITAINE: SyncTerritory = {
  id: 9,
  name: 'duché d’Aquitaine',
  shortName: null,
  nameEn: null,
  shortNameEn: null,
  kind: 'duchy',
  wikidata: 'Q209065',
  existsFrom: 602,
  existsTo: 1453,
  colour: null,
  suzerain: null,
  suzerainName: null,
}

/** The records the CMS lists. */
const LISTED = [
  { id: 1, name: 'royaume de France', wikidata: 'Q70972' },
  { id: 9, name: 'duché d’Aquitaine', wikidata: 'Q209065' },
]

/**
 * The dialogue open on Aquitaine.
 * @param territories - the map's territories, the first the suzerain's
 * @returns the store, the ports, the notices and the user
 */
function open(territories: readonly YearTerritory[] = [FRANCE, AQUITAINE]) {
  const store = createCartographerStore({
    edition: { document: openEmptyYear(1300), clone: cloneYearDocument },
    viewport: { viewport: UNFRAMED },
  })
  for (const territory of territories)
    store.getState().createTerritory(territory, { kind: 'create-territory', label: 'create' })
  const records = {
    add: vi.fn<CmsTerritoryPort['add']>(() =>
      Promise.resolve({ kind: 'linked', id: 513, created: true })
    ),
    list: vi.fn<CmsTerritoryPort['list']>(() =>
      Promise.resolve({ kind: 'read', territories: LISTED })
    ),
  }
  const sync = {
    read: vi.fn<CmsSyncPort['read']>((id) =>
      Promise.resolve({ kind: 'read', territory: { ...CMS_AQUITAINE, id } })
    ),
    readAll: vi.fn<CmsSyncPort['readAll']>(),
    write: vi.fn<CmsSyncPort['write']>(() =>
      Promise.resolve({ kind: 'read', territory: CMS_AQUITAINE })
    ),
  }
  const report = vi.fn<Report>()
  const sessionLost = vi.fn()
  const channel: CmsChannel = {
    mode: 'offline',
    territories: records,
    sync,
    pageOf: String,
    sessionLost,
    report,
  }
  store.getState().openTerritorySync('aquitaine')
  const show = () =>
    renderInEnglish(<SyncTerritoryDialog store={store} wikidata={WIKIDATA} />, {
      wrapper: ({ children }: { children: ReactNode }) => (
        <CmsChannelContext value={channel}>{children}</CmsChannelContext>
      ),
    })
  return { store, territories: records, sync, report, sessionLost, show, user: userEvent.setup() }
}

/**
 * A field's row, once the CMS is read.
 * @param field - its name
 * @returns the map's box, the CMS's, and the middle column
 */
async function rowOf(field: string) {
  const map = await screen.findByRole<HTMLInputElement>('checkbox', {
    name: new RegExp(`^${field} — the map`),
  })
  const row = map.closest('li')
  if (row === null) throw new Error(`no row for ${field}`)
  const cms = within(row).getByRole<HTMLInputElement>('checkbox', { name: /the CMS/ })
  return { map, cms, middle: () => row.querySelector('.sync-territory__value')?.textContent }
}

/**
 * Aquitaine as the map now holds it.
 * @param store - the store
 * @returns the territory
 */
const aquitaineOf = (store: ReturnType<typeof open>['store']) =>
  store.getState().document.territories.find(({ id }) => id === 'aquitaine')

/**
 * [Synchronize] pressed on Aquitaine's name, the CMS not answering yet.
 * @returns what `open` gives, and how the CMS answers
 */
async function pending() {
  const opened = open()
  let answer: () => void = () => undefined
  opened.sync.write.mockReturnValue(
    new Promise((resolve) => {
      answer = () => {
        resolve({ kind: 'read', territory: CMS_AQUITAINE })
      }
    })
  )
  opened.show()
  await opened.user.click((await rowOf('French name')).map)
  await opened.user.click((await rowOf('Exists from')).cms)
  await opened.user.click(screen.getByRole('button', { name: 'Synchronize' }))
  return {
    ...opened,
    answer: () => {
      answer()
    },
  }
}

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => undefined)
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('SyncTerritoryDialog', () => {
  describe('happy path', () => {
    it('writes the map’s name in the CMS and brings the books’ dates to the map', async () => {
      const { store, sync, show, user } = open()
      show()
      await user.click((await rowOf('French name')).map)
      await user.click((await rowOf('Exists from')).cms)
      await user.click(screen.getByRole('button', { name: 'Synchronize' }))

      await waitFor(() => {
        expect(store.getState().territorySync).toBeNull()
      })
      expect(sync.read).toHaveBeenCalledWith(9, 1300)
      expect(sync.write).toHaveBeenCalledWith(9, {
        year: 1300,
        map: '1300',
        values: { name: 'Duchy of Aquitaine' },
        above: [{ territory: 1, above: 'sovereign' }],
      })
      // What was not picked stays: the end is still the map's own, none
      expect(aquitaineOf(store)).toEqual({ ...AQUITAINE, existsFrom: 602 })
    })
  })

  describe('the one rule', () => {
    it('greys the box in front of one ticked, and gives it back once unticked', async () => {
      const { show, user } = open()
      show()
      const { map, cms, middle } = await rowOf('French name')
      expect(middle()).toBe('Select a value')

      await user.click(map)
      expect([map.checked, cms.disabled, middle()]).toEqual([true, true, 'Duchy of Aquitaine'])

      await user.click(map)
      expect([map.checked, cms.disabled, middle()]).toEqual([false, false, 'Select a value'])

      await user.click(cms)
      expect([map.disabled, middle()]).toEqual([true, 'duché d’Aquitaine'])
    })

    it('lets an empty value be picked, to erase the other side’s', async () => {
      const { sync, show, user } = open()
      show()
      const { map } = await rowOf('Exists to')
      expect(map.disabled).toBe(false)
      await user.click(map)
      await user.click(screen.getByRole('button', { name: 'Synchronize' }))
      expect(sync.write.mock.calls[0]?.[1].values).toEqual({ existsTo: null })
    })
  })

  describe('variants', () => {
    it('shows what both sides already hold, and names a suzerain with its Wikidata id', async () => {
      const { show, user } = open()
      show()
      expect((await rowOf('Rank')).middle()).toBe('duchy')
      const suzerain = await rowOf('Suzerain')
      await user.click(suzerain.map)
      expect(suzerain.middle()).toBe('royaume de France (Q70972)')
    })

    it('looks for a territory when no identifier ties one, then compares it and ties it', async () => {
      const { cmsId: _none, ...untied } = AQUITAINE
      const { store, sync, show, user } = open([FRANCE, { ...untied, wikidata: null }])
      show()
      await user.type(await screen.findByRole('combobox', { name: 'CMS territory' }), 'aquit')
      expect(screen.queryByRole('checkbox')).toBeNull()
      await user.click(await screen.findByRole('option', { name: /duché d’Aquitaine/ }))
      await rowOf('French name')
      await user.click(screen.getByRole('button', { name: 'Synchronize' }))

      await waitFor(() => {
        expect(aquitaineOf(store)?.cmsId).toBe(9)
      })
      // Nothing picked, nothing to write in the CMS
      expect(sync.write).not.toHaveBeenCalled()
    })

    it('creates the territory the CMS lacks, with no Wikidata id, then compares it', async () => {
      const { cmsId: _none, ...untied } = AQUITAINE
      const {
        territories: records,
        sync,
        show,
        user,
      } = open([FRANCE, { ...untied, wikidata: null }])
      show()
      await user.type(await screen.findByLabelText('English name'), 'Aquitaine')
      await user.click(screen.getByRole('button', { name: 'Add to the CMS' }))
      await rowOf('French name')
      expect(records.add).toHaveBeenCalledTimes(1)
      // Every letter of it: the search takes the keyboard once, not at each one
      expect(records.add.mock.calls[0]?.[0].nameEn).toBe('Aquitaine')
      expect(sync.read).toHaveBeenCalledWith(513, 1300)
    })

    it('replaces a number no territory has any more by the one chosen', async () => {
      const { store, show, user } = open([FRANCE, { ...AQUITAINE, wikidata: null, cmsId: 777 }])
      show()
      await user.click(await screen.findByRole('button', { name: /^Tie to duché d’Aquitaine/ }))
      await rowOf('French name')
      await user.click(screen.getByRole('button', { name: 'Synchronize' }))
      await waitFor(() => {
        expect(aquitaineOf(store)?.cmsId).toBe(9)
      })
    })

    it('leaves a good number as it is when its box is not ticked', async () => {
      const { store, show, user } = open([FRANCE, { ...AQUITAINE, cmsId: 1 }])
      show()
      await user.click((await rowOf('Exists from')).cms)
      await user.click(screen.getByRole('button', { name: 'Synchronize' }))
      await waitFor(() => {
        expect(aquitaineOf(store)?.existsFrom).toBe(602)
      })
      expect(aquitaineOf(store)?.cmsId).toBe(1)
    })

    it('proposes the record of a like name before a second one is created, and ties it', async () => {
      const { cmsId: _none, ...untied } = AQUITAINE
      const {
        store,
        territories: records,
        show,
        user,
      } = open([FRANCE, { ...untied, wikidata: null }])
      show()
      const tie = await screen.findByRole('button', {
        name: 'Tie to duché d’Aquitaine — CMS ID 9',
      })
      expect(screen.queryByRole('button', { name: /royaume de France/ })).toBeNull()
      // Nothing is forbidden: the creation stays under it
      expect(screen.getByLabelText('English name')).toBeTruthy()
      await user.click(tie)
      await rowOf('French name')
      await user.click(screen.getByRole('button', { name: 'Synchronize' }))

      await waitFor(() => {
        expect(aquitaineOf(store)?.cmsId).toBe(9)
      })
      expect(records.add).not.toHaveBeenCalled()
    })

    it('leads to the suzerain first when the CMS could not name it', async () => {
      const { cmsId: _none, ...untied } = FRANCE
      const { store, show, user } = open([{ ...untied, wikidata: null }, AQUITAINE])
      show()
      expect((await rowOf('Suzerain')).middle()).toBe(
        'Kingdom of France is not tied to the CMS yet'
      )
      await user.click(screen.getByRole('button', { name: 'Synchronize it first' }))
      expect(store.getState().territorySync).toBe('france')
    })
  })

  describe('managed errors', () => {
    it('changes nothing on the map when the CMS refuses, and keeps what was ticked', async () => {
      const { store, sync, report, show, user } = open()
      sync.write.mockResolvedValue({ kind: 'refused', reason: 'Nom requis' })
      show()
      const name = await rowOf('French name')
      await user.click(name.map)
      await user.click((await rowOf('Exists from')).cms)
      await user.click(screen.getByRole('button', { name: 'Synchronize' }))

      await waitFor(() => {
        expect(report).toHaveBeenCalledWith({
          tone: 'alarm',
          topic: 'cms',
          text: 'The CMS refused: Nom requis',
        })
      })
      expect(aquitaineOf(store)).toEqual(AQUITAINE)
      expect(name.map.checked).toBe(true)
    })

    it('closes and says so when the CMS is not started', async () => {
      const { store, territories: records, report, show } = open()
      records.list.mockResolvedValue({ kind: 'offline' })
      show()
      await waitFor(() => {
        expect(store.getState().territorySync).toBeNull()
      })
      expect(report.mock.calls[0]?.[0].text).toContain('The CMS does not answer')
    })

    it('opens the session’s dialogue when the session expired', async () => {
      const { territories: records, sessionLost, show } = open()
      records.list.mockResolvedValue({ kind: 'signedOut' })
      show()
      await waitFor(() => {
        expect(sessionLost).toHaveBeenCalledTimes(1)
      })
    })
  })

  // The review of 2026-12-23: an answer that lands after the dialogue was closed
  describe('an answer that lands late', () => {
    it('leaves open the dialogue of another territory, and writes the map all the same', async () => {
      const { store, user, answer } = await pending()
      await user.click(screen.getByRole('button', { name: 'Cancel' }))
      act(() => {
        store.getState().openTerritorySync('france')
      })
      answer()
      await waitFor(() => {
        expect(aquitaineOf(store)?.existsFrom).toBe(602)
      })
      expect(store.getState().territorySync).toBe('france')
    })

    it('keeps what was edited on the territory meanwhile', async () => {
      const { store, answer } = await pending()
      act(() => {
        store
          .getState()
          .editTerritories([{ ...AQUITAINE, colour: '#112233' }], { kind: 'edit', label: 'edit' })
      })
      answer()
      await waitFor(() => {
        expect(aquitaineOf(store)).toEqual({ ...AQUITAINE, colour: '#112233', existsFrom: 602 })
      })
    })

    it('sends nothing twice, even from a dialogue opened again', async () => {
      const { store, sync, user, answer } = await pending()
      await user.click(screen.getByRole('button', { name: 'Cancel' }))
      act(() => {
        store.getState().openTerritorySync('aquitaine')
      })
      await rowOf('French name')
      const button = screen.getByRole<HTMLButtonElement>('button', { name: 'Synchronizing…' })
      expect(button.disabled).toBe(true)
      expect(sync.write).toHaveBeenCalledTimes(1)
      answer()
      await waitFor(() => {
        expect(store.getState().cmsSending).toBe(false)
      })
    })

    it('says loudly that the territory is gone from the map', async () => {
      const { store, report, answer } = await pending()
      act(() => {
        store.getState().undo()
      })
      expect(aquitaineOf(store)).toBeUndefined()
      answer()
      await waitFor(() => {
        expect(report).toHaveBeenCalledTimes(1)
      })
      expect(console.error).toHaveBeenCalled()
    })

    it('says loudly that the map refused the values', async () => {
      const { store, report, answer } = await pending()
      store.setState({ editTerritories: () => false })
      answer()
      await waitFor(() => {
        expect(report).toHaveBeenCalledTimes(1)
      })
      expect(console.error).toHaveBeenCalled()
      expect(aquitaineOf(store)).toEqual(AQUITAINE)
    })
  })

  describe('unmanaged errors', () => {
    it('says a dev server gone, loudly and on screen', async () => {
      const { sync, report, show, user } = open()
      sync.write.mockRejectedValue(new TypeError('Failed to fetch'))
      show()
      await user.click((await rowOf('French name')).map)
      await user.click(screen.getByRole('button', { name: 'Synchronize' }))
      await waitFor(() => {
        expect(report.mock.calls[0]?.[0].text).toBe('The CMS refused: Failed to fetch')
      })
      expect(console.error).toHaveBeenCalled()
    })
  })

  describe('edge cases', () => {
    it('leaves no step in the history when nothing changes on the map', async () => {
      const { store, show, user } = open()
      show()
      await user.click((await rowOf('French name')).map)
      const { version } = store.getState()
      await user.click(screen.getByRole('button', { name: 'Synchronize' }))
      await waitFor(() => {
        expect(store.getState().territorySync).toBeNull()
      })
      expect(store.getState().version).toBe(version)
    })

    it('shows nothing when no territory is asked for', () => {
      const { store, territories: records, show } = open()
      store.getState().closeTerritorySync()
      show()
      expect(screen.queryByRole('dialog')).toBeNull()
      expect(records.list).not.toHaveBeenCalled()
    })
  })
})
