import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { cloneYearDocument } from '@europe-historical-atlas/core/data/yearDocument'

import { openEmptyYear } from '../../../../state/openEmptyYear'
import { createCartographerStore } from '../../../../state/store'
import { UNFRAMED } from '../../../../viewport/viewport'
import { renderInEnglish } from '../../../testing/renderInEnglish'
import { CmsChannelContext } from '../../../utils/cmsChannel'

import { TerritoryDialog } from './TerritoryDialog'

import type {
  CmsTerritoryPort,
  TerritoriesRead,
  TerritoryAdded,
} from '../../../../persistence/cmsTerritory'
import type { Report } from '../../../../persistence/notice'
import type { WikidataFacts } from '../../../../wikidata/wikidataFacts'
import type { WikidataSource } from '../../../../wikidata/wikidataSource'
import type { CmsChannel } from '../../../utils/cmsChannel'
import type { YearTerritory } from '@europe-historical-atlas/core/data/yearFormat'
import type { ReactNode } from 'react'

/** The County of Tripoli, as Wikidata gives it. */
const TRIPOLI: WikidataFacts = {
  id: 'Q272033',
  labels: { en: 'County of Tripoli', fr: 'comté de Tripoli' },
  inception: 1102,
  dissolved: 1289,
  belongsTo: [],
  imperialState: false,
  vassalState: false,
  predecessors: [],
  successors: [],
  wikipedia: { en: null, fr: null },
  notASubject: null,
}

/** Wikidata answering with Tripoli. */
const WIKIDATA: WikidataSource = {
  read: () => Promise.resolve({ found: new Map([[TRIPOLI.id, TRIPOLI]]), unknown: [] }),
}

/** Tripoli on the map, tied to Wikidata and to no record of the CMS. */
const TRIPOLI_ON_MAP: YearTerritory = {
  id: 'county-of-tripoli',
  name: 'County of Tripoli',
  rank: 'county',
  status: 'country',
  suzerain: null,
  existsFrom: null,
  existsTo: null,
  colour: null,
  wikidata: 'Q272033',
}

const STEP = { kind: 'create-territory', label: 'create territory' }

/**
 * The dialogue on Tripoli, on the author's machine, the CMS answering as asked.
 * @param answer - what the CMS answers, made at the click
 * @param territory - the territory edited
 * @param listed - what the CMS answers when its records are read
 * @returns the store, the user, the port, the session's spy and how to unmount the dialogue
 */
function openOffline(
  answer: () => Promise<TerritoryAdded>,
  territory: YearTerritory = TRIPOLI_ON_MAP,
  listed: TerritoriesRead = { kind: 'read', territories: [] }
) {
  const store = createCartographerStore({
    edition: { document: openEmptyYear(1100), clone: cloneYearDocument },
    viewport: { viewport: UNFRAMED },
  })
  store.getState().createTerritory(territory, STEP)
  const records = {
    add: vi.fn<CmsTerritoryPort['add']>(answer),
    list: vi.fn<CmsTerritoryPort['list']>(() => Promise.resolve(listed)),
  }
  const sessionLost = vi.fn()
  const report = vi.fn<Report>()
  const channel: CmsChannel = {
    mode: 'offline',
    sync: { read: vi.fn(), readAll: vi.fn(), write: vi.fn() },
    territories: records,
    pageOf: (id) => `http://localhost:3100/admin/collections/territories/${String(id)}`,
    sessionLost,
    report,
  }
  const { unmount } = renderInEnglish(
    <TerritoryDialog
      store={store}
      editing={territory}
      isOpen
      onClose={vi.fn()}
      wikidata={WIKIDATA}
    />,
    {
      wrapper: ({ children }: { children: ReactNode }) => (
        <CmsChannelContext value={channel}>{children}</CmsChannelContext>
      ),
    }
  )
  return { store, territories: records, sessionLost, report, unmount, user: userEvent.setup() }
}

/**
 * A creation nobody asks for.
 * @returns the CMS not started
 */
const never = () => Promise.resolve<TerritoryAdded>({ kind: 'offline' })

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => undefined)
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
})

afterEach(() => {
  vi.restoreAllMocks()
})

// CARTO-498, the flow offline: « Ajouter au CMS » from the territory's form
describe('TerritoryDialog — « Ajouter au CMS »', () => {
  describe('happy path', () => {
    it('creates Tripoli in the CMS, ties the territory to it, and links to its page', async () => {
      const {
        store,
        territories: records,
        user,
      } = openOffline(() => Promise.resolve({ kind: 'linked', id: 512, created: true }))
      await user.click(await screen.findByRole('button', { name: 'Add to the CMS' }))
      expect(records.add).toHaveBeenCalledWith({
        name: 'comté de Tripoli',
        nameEn: 'County of Tripoli',
        kind: 'county',
        wikidata: 'Q272033',
        existsFrom: 1102,
        existsTo: 1289,
      })
      expect(await screen.findByText(/^Created in the CMS, no\. 512\./)).toBeTruthy()
      const link = screen.getByRole('link', { name: 'Complete its record in the CMS' })
      expect(link.getAttribute('href')).toBe(
        'http://localhost:3100/admin/collections/territories/512'
      )
      await user.click(screen.getByRole('button', { name: 'OK' }))
      expect(store.getState().document.territories[0]?.cmsId).toBe(512)
    })
  })

  describe('variants', () => {
    it('says the CMS already had it, and ties the territory to that one', async () => {
      const { store, user } = openOffline(() =>
        Promise.resolve({ kind: 'linked', id: 42, created: false })
      )
      await user.click(await screen.findByRole('button', { name: 'Add to the CMS' }))
      expect(
        await screen.findByText('The CMS already had it: tied to territory no. 42.')
      ).toBeTruthy()
      await user.click(screen.getByRole('button', { name: 'OK' }))
      expect(store.getState().document.territories[0]?.cmsId).toBe(42)
    })

    // CARTO-794: with no Wikidata item, the number the CMS gives is the identifier
    it('creates a territory with no Wikidata item, and ties it by the number the CMS gave', async () => {
      const {
        store,
        territories: records,
        user,
      } = openOffline(() => Promise.resolve({ kind: 'linked', id: 513, created: true }), {
        ...TRIPOLI_ON_MAP,
        name: 'Thuringe',
        wikidata: null,
      })
      expect(screen.queryByRole('button', { name: 'Add to the CMS' })).toBeNull()
      await user.type(screen.getByLabelText('English name'), 'Thuringia')
      await user.click(screen.getByRole('button', { name: 'Add to the CMS' }))
      expect(records.add).toHaveBeenCalledWith({
        name: 'Thuringe',
        nameEn: 'Thuringia',
        kind: 'county',
        wikidata: null,
        existsFrom: null,
        existsTo: null,
      })
      // Named in the form at once, with no export of the base
      expect(await screen.findByText('Thuringe — CMS ID 513')).toBeTruthy()
      await user.click(screen.getByRole('button', { name: 'OK' }))
      expect(store.getState().document.territories[0]).toMatchObject({
        cmsId: 513,
        wikidata: null,
      })
    })

    it('keeps the territory created in the list when the dialogue is cancelled', async () => {
      const { store, user } = openOffline(
        () => Promise.resolve({ kind: 'linked', id: 513, created: true }),
        { ...TRIPOLI_ON_MAP, name: 'Thuringe', wikidata: null }
      )
      await user.type(screen.getByLabelText('English name'), 'Thuringia')
      await user.click(screen.getByRole('button', { name: 'Add to the CMS' }))
      await screen.findByText(/^Created in the CMS, no\. 513\./)
      await user.click(screen.getByRole('button', { name: 'Cancel' }))
      expect(store.getState().document.territories[0]?.cmsId).toBeUndefined()
      expect(store.getState().cmsTerritories).toEqual([
        expect.objectContaining({ id: 513, name: 'Thuringe', wikidata: null }),
      ])
    })

    it('offers the page, not the button, to a territory already tied', () => {
      openOffline(() => Promise.resolve({ kind: 'offline' }), { ...TRIPOLI_ON_MAP, cmsId: 42 })
      expect(screen.getByRole('link', { name: 'Complete its record in the CMS' })).toBeTruthy()
      expect(screen.queryByRole('button', { name: 'Add to the CMS' })).toBeNull()
    })
  })

  // CARTO-794: a record that exists is shown before it is created twice
  describe('the records of a like name', () => {
    const RECORD = {
      id: 42,
      name: 'comté de Tripoli',
      wikidata: null,
      kind: 'county',
      existsFrom: 1102,
      existsTo: null,
    }

    it('reads the CMS live, shows the record with its kind and years, and ties it', async () => {
      const { store, user } = openOffline(never, TRIPOLI_ON_MAP, {
        kind: 'read',
        territories: [RECORD],
      })
      const tie = await screen.findByRole('button', { name: 'Tie to comté de Tripoli — CMS ID 42' })
      expect(tie.closest('li')?.textContent).toContain('county, 1102 – …')
      await user.click(tie)
      expect(screen.queryByRole('button', { name: /^Tie to/ })).toBeNull()
      await user.click(screen.getByRole('button', { name: 'OK' }))
      expect(store.getState().document.territories[0]?.cmsId).toBe(42)
    })

    it('shows none when the Wikidata item already answers', async () => {
      const { store } = openOffline(never, TRIPOLI_ON_MAP, {
        kind: 'read',
        territories: [{ ...RECORD, wikidata: 'Q272033' }],
      })
      await vi.waitFor(() => {
        expect(store.getState().cmsTerritories).toHaveLength(1)
      })
      await screen.findByRole('button', { name: 'Add to the CMS' })
      expect(screen.queryByRole('button', { name: /^Tie to/ })).toBeNull()
    })

    it('says that the list may be old when the CMS cannot be read, with no alarm', async () => {
      const { report, sessionLost } = openOffline(never, TRIPOLI_ON_MAP, { kind: 'signedOut' })
      expect(await screen.findByText(/^The CMS could not be read/)).toBeTruthy()
      expect(report).not.toHaveBeenCalled()
      expect(sessionLost).not.toHaveBeenCalled()
    })

    // The review of 2026-12-23: closed before the answer and opened again, it created the same record twice
    it('does not offer a second creation while the first is on its way, the dialogue opened again', async () => {
      const {
        store,
        territories: records,
        unmount,
        user,
      } = openOffline(() => new Promise<TerritoryAdded>(() => undefined))
      await user.click(await screen.findByRole('button', { name: 'Add to the CMS' }))
      unmount()
      expect(store.getState().cmsSending).toBe(true)
      expect(records.add).toHaveBeenCalledTimes(1)
    })

    it('keeps a territory created while the CMS was being read', async () => {
      const { store, territories: records } = openOffline(never, TRIPOLI_ON_MAP, {
        kind: 'read',
        territories: [RECORD],
      })
      store.getState().setCmsTerritories([{ id: 513, name: 'Thuringe', wikidata: null }])
      await vi.waitFor(() => {
        expect(store.getState().cmsTerritories.map(({ id }) => id)).toEqual([42, 513])
      })
      expect(records.list).toHaveBeenCalledTimes(1)
    })

    it('does not read the CMS for a territory already tied', () => {
      const { territories: records } = openOffline(never, { ...TRIPOLI_ON_MAP, cmsId: 42 })
      expect(records.list).not.toHaveBeenCalled()
    })
  })

  describe('managed errors', () => {
    it('asks to start the CMS when it does not answer, in the alarm dialogue too, and writes nothing', async () => {
      const { store, report, user } = openOffline(() => Promise.resolve({ kind: 'offline' }))
      await user.click(await screen.findByRole('button', { name: 'Add to the CMS' }))
      const sentence = 'The CMS does not answer: start it, then try again. Nothing was written.'
      expect((await screen.findByRole('alert')).textContent).toBe(sentence)
      expect(report).toHaveBeenCalledWith({ tone: 'alarm', topic: 'cms', text: sentence })
      await user.click(screen.getByRole('button', { name: 'OK' }))
      expect(store.getState().document.territories[0]?.cmsId).toBeUndefined()
    })

    it('asks to sign in again when the session expired, opens its dialogue, and writes nothing', async () => {
      const { store, sessionLost, user } = openOffline(() => Promise.resolve({ kind: 'signedOut' }))
      await user.click(await screen.findByRole('button', { name: 'Add to the CMS' }))
      expect((await screen.findByRole('alert')).textContent).toBe(
        'Your CMS session has expired: sign in again, then try again. Nothing was written.'
      )
      expect(sessionLost).toHaveBeenCalledTimes(1)
      await user.click(screen.getByRole('button', { name: 'OK' }))
      expect(store.getState().document.territories[0]?.cmsId).toBeUndefined()
    })

    it('says no other outcome as a lost session', async () => {
      const { sessionLost, user } = openOffline(() => Promise.resolve({ kind: 'offline' }))
      await user.click(await screen.findByRole('button', { name: 'Add to the CMS' }))
      await screen.findByRole('alert')
      expect(sessionLost).not.toHaveBeenCalled()
    })

    it('hands back the CMS refusal in its words', async () => {
      const { user } = openOffline(() => Promise.resolve({ kind: 'refused', reason: 'Nom requis' }))
      await user.click(await screen.findByRole('button', { name: 'Add to the CMS' }))
      expect((await screen.findByRole('alert')).textContent).toBe(
        'The CMS refused: Nom requis. Nothing was written.'
      )
    })
  })

  describe('unmanaged errors', () => {
    it('says a dev server gone as a refusal, and logs it', async () => {
      const { user } = openOffline(() => Promise.reject(new TypeError('Failed to fetch')))
      await user.click(await screen.findByRole('button', { name: 'Add to the CMS' }))
      expect((await screen.findByRole('alert')).textContent).toContain('Failed to fetch')
      expect(console.error).toHaveBeenCalled()
    })
  })

  describe('edge cases', () => {
    it('offers no button online', async () => {
      const store = createCartographerStore({
        edition: { document: openEmptyYear(1100), clone: cloneYearDocument },
        viewport: { viewport: UNFRAMED },
      })
      store.getState().createTerritory(TRIPOLI_ON_MAP, STEP)
      renderInEnglish(
        <TerritoryDialog
          store={store}
          editing={TRIPOLI_ON_MAP}
          isOpen
          onClose={vi.fn()}
          wikidata={WIKIDATA}
        />
      )
      expect((await screen.findAllByText(/County of Tripoli/)).length).toBeGreaterThan(0)
      expect(screen.queryByRole('button', { name: 'Add to the CMS' })).toBeNull()
    })

    it('tells the session it was refused even when the dialogue closed before the answer', async () => {
      let answer: (outcome: TerritoryAdded) => void = () => undefined
      const { sessionLost, unmount, user } = openOffline(
        () => new Promise<TerritoryAdded>((resolve) => (answer = resolve))
      )
      await user.click(await screen.findByRole('button', { name: 'Add to the CMS' }))
      unmount()

      answer({ kind: 'signedOut' })
      await Promise.resolve()

      expect(sessionLost).toHaveBeenCalledTimes(1)
    })

    it('does not tie the territory when its Wikidata item changed while the CMS answered', async () => {
      let answer: (outcome: TerritoryAdded) => void = () => undefined
      const { store, user } = openOffline(
        () => new Promise<TerritoryAdded>((resolve) => (answer = resolve))
      )
      await user.click(await screen.findByRole('button', { name: 'Add to the CMS' }))
      const wikidata = screen.getByLabelText('Wikidata id')
      await user.clear(wikidata)
      await user.type(wikidata, 'Q1')

      answer({ kind: 'linked', id: 512, created: true })
      await screen.findByText(/^Created in the CMS, no\. 512\./)
      await user.click(screen.getByRole('button', { name: 'OK' }))

      expect(store.getState().document.territories[0]?.cmsId).toBeUndefined()
      expect(console.warn).toHaveBeenCalledWith(expect.stringContaining('not tied'))
    })

    it('waits while the CMS answers: the button cannot be clicked twice', async () => {
      const { territories: records, user } = openOffline(
        () => new Promise<TerritoryAdded>(() => undefined)
      )
      await user.click(await screen.findByRole('button', { name: 'Add to the CMS' }))
      const waiting = screen.getByRole('button', { name: 'Adding to the CMS…' })
      expect(waiting.hasAttribute('disabled')).toBe(true)
      expect(records.add).toHaveBeenCalledTimes(1)
    })
  })
})
