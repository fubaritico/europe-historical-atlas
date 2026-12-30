import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { cloneYearDocument } from '@europe-historical-atlas/core/data/yearDocument'

import { openEmptyYear } from '../../../state/openEmptyYear'
import { createCartographerStore } from '../../../state/store'
import { UNFRAMED } from '../../../viewport/viewport'
import { renderInEnglish } from '../../testing/renderInEnglish'
import { CmsChannelContext } from '../../utils/cmsChannel'

import { SyncMapDialog } from './SyncMapDialog'

import type { CmsSyncPort } from '../../../persistence/cmsSync'
import type { CmsTerritoryPort } from '../../../persistence/cmsTerritory'
import type { Report } from '../../../persistence/notice'
import type { CmsChannel } from '../../utils/cmsChannel'
import type { SyncTerritory, SyncValues } from '@europe-historical-atlas/core/data/territorySync'
import type { YearTerritory } from '@europe-historical-atlas/core/data/yearFormat'
import type { ReactNode } from 'react'

/**
 * A sovereign duchy of the map, tied to its record.
 * @param id - its id and its name
 * @param record - its record's number
 * @param existsFrom - its beginning
 * @returns the territory
 */
function duchy(id: string, record: number, existsFrom: number | null = null): YearTerritory {
  return {
    id,
    name: id,
    rank: 'duchy',
    status: null,
    suzerain: null,
    existsFrom,
    existsTo: null,
    colour: null,
    wikidata: null,
    cmsId: record,
  }
}

/**
 * The same duchy in the CMS.
 * @param id - its number
 * @param name - its name
 * @param existsFrom - its beginning
 * @returns the record
 */
function land(id: number, name: string, existsFrom: number | null): SyncTerritory {
  return {
    id,
    name,
    kind: 'duchy',
    wikidata: null,
    existsFrom,
    existsTo: null,
    shortName: null,
    nameEn: null,
    shortNameEn: null,
    colour: null,
    suzerain: 'sovereign',
    suzerainName: null,
  }
}

const MAP = [duchy('Milan', 1), duchy('Ferrara', 2, 1264), duchy('Modena', 3, 1288)]

/**
 * The dialogue open on a map of three duchies, over a CMS that keeps what it is sent.
 * @param refuse - why the CMS refuses a record, or `null`
 * @returns the store, the ports, the notices and the user
 */
function open(refuse: (id: number) => string | null = () => null) {
  const store = createCartographerStore({
    edition: { document: openEmptyYear(1500), clone: cloneYearDocument },
    viewport: { viewport: UNFRAMED },
  })
  for (const territory of MAP)
    store.getState().createTerritory(territory, { kind: 'create-territory', label: 'create' })
  const base = new Map(
    [land(1, 'Milan', 1395), land(2, 'Ferrara', 1471), land(3, 'Modena', null)].map((each) => [
      each.id,
      each,
    ])
  )
  const sync = {
    read: vi.fn<CmsSyncPort['read']>(),
    readAll: vi.fn<CmsSyncPort['readAll']>(() =>
      Promise.resolve({ kind: 'read', territories: [...base.values()] })
    ),
    write: vi.fn<CmsSyncPort['write']>((id, { values }) => {
      const reason = refuse(id)
      if (reason !== null) return Promise.resolve({ kind: 'refused', reason })
      const record = { ...base.get(id), ...(values as Partial<SyncValues>) } as SyncTerritory
      base.set(id, record)
      return Promise.resolve({ kind: 'read', territory: record })
    }),
  }
  const records = {
    add: vi.fn<CmsTerritoryPort['add']>(),
    list: vi.fn<CmsTerritoryPort['list']>(() =>
      Promise.resolve({
        kind: 'read',
        territories: [...base.values()].map(({ id, name, wikidata }) => ({ id, name, wikidata })),
      })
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
  renderInEnglish(<SyncMapDialog store={store} />, {
    wrapper: ({ children }: { children: ReactNode }) => (
      <CmsChannelContext value={channel}>{children}</CmsChannelContext>
    ),
  })
  act(() => {
    store.getState().openMapSync()
  })
  const beginnings = () => store.getState().document.territories.map((each) => each.existsFrom)
  return { store, sync, report, sessionLost, beginnings, user: userEvent.setup() }
}

/**
 * A box of the list.
 * @param territory - the territory
 * @param side - `map` or `CMS`
 * @returns the box
 */
const box = (territory: string, side: string) =>
  screen.getByRole<HTMLInputElement>('checkbox', {
    name: new RegExp(`^${territory}: Exists from — the ${side}`),
  })

/**
 * The dialogue's own node.
 * @returns it
 */
function node(): HTMLDialogElement {
  const dialog = document.querySelector('dialog')
  if (dialog === null) throw new Error('no dialogue')
  return dialog
}

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => undefined)
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('SyncMapDialog', () => {
  describe('happy path', () => {
    it('lists the differences, picks the CMS for all but one, writes both sides, and lists what is left', async () => {
      const { store, sync, beginnings, user } = open()
      await user.click(await screen.findByRole('button', { name: 'The CMS' }))
      // Modena's beginning is unknown to the CMS: « for all » leaves it
      expect(
        [box('Milan', 'CMS'), box('Ferrara', 'CMS'), box('Modena', 'CMS')].map(
          (each) => each.checked
        )
      ).toEqual([true, true, false])
      await user.click(box('Ferrara', 'CMS'))
      await user.click(box('Ferrara', 'map'))
      expect(screen.getByRole('status').textContent).toBe('2 values picked')
      await user.click(screen.getByRole('button', { name: 'Synchronize' }))

      await waitFor(() => {
        expect(screen.queryByText('Milan')).toBeNull()
      })
      expect(beginnings()).toEqual([1395, 1264, 1288])
      expect(sync.write.mock.calls.map(([id, { values }]) => [id, values])).toEqual([
        [2, { existsFrom: 1264 }],
      ])
      expect(screen.queryByText('Ferrara')).toBeNull()
      expect(screen.getByText('Modena')).toBeTruthy()
      expect(store.getState().undoLabel).toBe('synchronize the map with the CMS')
    })
  })

  describe('variants', () => {
    it('takes the picks of a field back', async () => {
      const { user } = open()
      await user.click(await screen.findByRole('button', { name: 'The map' }))
      await user.click(screen.getByRole('button', { name: 'None' }))
      expect(screen.getByRole('status').textContent).toBe('No value picked')
      expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Synchronize' }).disabled).toBe(
        true
      )
    })
  })

  describe('managed errors', () => {
    it('says what the CMS refused with the territory’s name, and writes the others', async () => {
      const { sync, user } = open((id) => (id === 2 ? 'date refusée' : null))
      await user.click(await screen.findByRole('button', { name: 'The map' }))
      await user.click(screen.getByRole('button', { name: 'Synchronize' }))

      const alert = await screen.findByRole('alert')
      expect(within(alert).getByText('Ferrara: date refusée')).toBeTruthy()
      expect(sync.write.mock.calls.map(([id]) => id)).toEqual([2, 3])
      await waitFor(() => {
        expect(screen.queryByText('Modena')).toBeNull()
      })
      expect(box('Ferrara', 'map').checked).toBe(true)
    })

    it('stops when the CMS is gone, what is written off the list, the rest still ticked', async () => {
      const { sync, report, user } = open()
      sync.write.mockImplementationOnce((id) =>
        Promise.resolve({ kind: 'read', territory: land(id, 'Ferrara', 1264) })
      )
      sync.write.mockResolvedValueOnce({ kind: 'offline' })
      await user.click(await screen.findByRole('button', { name: 'The map' }))
      await user.click(screen.getByRole('button', { name: 'Synchronize' }))

      await waitFor(() => {
        expect(report).toHaveBeenCalledWith(expect.objectContaining({ tone: 'alarm' }))
      })
      await waitFor(() => {
        expect(screen.queryByText('Ferrara')).toBeNull()
      })
      expect(box('Modena', 'map').checked).toBe(true)
      expect(sync.readAll).toHaveBeenCalledTimes(1)
    })

    it('closes when the CMS cannot be read, and asks to sign in again', async () => {
      const { store, sync, sessionLost } = open()
      sync.readAll.mockReset()
      act(() => {
        store.getState().closeMapSync()
      })
      sync.readAll.mockResolvedValue({ kind: 'signedOut' })
      act(() => {
        store.getState().openMapSync()
      })
      await waitFor(() => {
        expect(sessionLost).toHaveBeenCalled()
      })
      expect(store.getState().mapSync).toBe(false)
    })
  })

  describe('unmanaged errors', () => {
    it('stops, said on screen and in the console, when the dev server fails', async () => {
      const loud = vi.spyOn(console, 'error').mockImplementation(() => undefined)
      const { sync, report, beginnings, user } = open()
      sync.write.mockRejectedValue(new Error('gone'))
      await user.click(await screen.findByRole('button', { name: 'The map' }))
      await user.click(screen.getByRole('button', { name: 'Synchronize' }))
      await waitFor(() => {
        expect(report).toHaveBeenCalled()
      })
      expect(loud).toHaveBeenCalled()
      expect(beginnings()).toEqual([null, 1264, 1288])
    })
  })

  describe('edge cases', () => {
    it('stays open while it writes', async () => {
      const { store, sync, user } = open()
      sync.write.mockReturnValue(new Promise(() => undefined))
      await user.click(await screen.findByRole('button', { name: 'The map' }))
      await user.click(screen.getByRole('button', { name: 'Synchronize' }))
      expect(screen.getByRole('status').textContent).toBe('Synchronizing: 0 of 2…')
      // ‹escape› held back; closed by the browser all the same, it opens again with what it was doing
      expect(fireEvent(node(), new Event('cancel', { cancelable: true }))).toBe(false)
      act(() => {
        node().close()
      })
      expect(node().hasAttribute('open')).toBe(true)
      expect(screen.getByRole('status').textContent).toBe('Synchronizing: 0 of 2…')
      expect(store.getState().mapSync).toBe(true)
    })

    it('sends nothing more until the list is read again', async () => {
      const { sync, user } = open()
      await user.click(await screen.findByRole('button', { name: 'The map' }))
      sync.readAll.mockReturnValue(new Promise(() => undefined))
      await user.click(screen.getByRole('button', { name: 'Synchronize' }))
      await waitFor(() => {
        expect(sync.readAll).toHaveBeenCalledTimes(2)
      })
      expect(box('Ferrara', 'CMS').disabled).toBe(true)
      expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Synchronize' }).disabled).toBe(
        true
      )
    })

    it('closes on ‹escape› when nothing is being written', async () => {
      const { store } = open()
      await screen.findByRole('button', { name: 'The map' })
      expect(fireEvent(node(), new Event('cancel', { cancelable: true }))).toBe(true)
      act(() => {
        node().close()
      })
      expect(store.getState().mapSync).toBe(false)
    })
  })
})
