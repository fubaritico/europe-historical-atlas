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

import type { WikidataSource } from '../../../../wikidata/wikidataSource'
import type { CmsChannel } from '../../../utils/cmsChannel'
import type { ContentTerritory } from '@europe-historical-atlas/core/data/contentFormat'
import type { YearTerritory } from '@europe-historical-atlas/core/data/yearFormat'
import type { ReactNode } from 'react'

/** Wikidata knowing nothing. */
const WIKIDATA: WikidataSource = {
  read: () => Promise.resolve({ found: new Map(), unknown: [] }),
}

/** The Kingdom of Castile in the CMS: its name, its beginning, no end. */
const CASTILE: ContentTerritory = {
  id: 16,
  name: 'royaume de Castille',
  wikidata: 'Q217196',
  existsFrom: 1065,
  existsTo: null,
}

/** Castile on the map, aligned on the CMS: its number, its name and its beginning the CMS's, an end of its own. */
const ALIGNED: YearTerritory = {
  id: 'castile',
  name: 'royaume de Castille',
  rank: 'kingdom',
  status: 'country',
  suzerain: null,
  existsFrom: 1065,
  existsTo: 1230,
  colour: null,
  wikidata: 'Q217196',
  cmsId: 16,
}

/**
 * The dialogue on a territory, on the author's machine.
 * @param territory - the territory edited
 * @returns the store and the user
 */
function open(territory: YearTerritory) {
  const store = createCartographerStore({
    edition: { document: openEmptyYear(1100), clone: cloneYearDocument },
    viewport: { viewport: UNFRAMED },
  })
  store
    .getState()
    .createTerritory(territory, { kind: 'create-territory', label: 'create territory' })
  store.getState().setCmsTerritories([CASTILE])
  const channel: CmsChannel = {
    mode: 'offline',
    sync: { read: vi.fn(), readAll: vi.fn(), write: vi.fn() },
    territories: { add: vi.fn(), list: vi.fn() },
    pageOf: (id) => `http://localhost:3100/admin/collections/territories/${String(id)}`,
    sessionLost: vi.fn(),
    report: vi.fn(),
  }
  renderInEnglish(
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
  return { store, user: userEvent.setup() }
}

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => undefined)
})

afterEach(() => {
  vi.restoreAllMocks()
})

// The dev, 2026-12-23 (CARTO-794): nothing is locked any more, the map and the CMS are corrected then synchronised
describe('TerritoryDialog — a territory aligned on the CMS', () => {
  it('leaves its name and its dates to be corrected, and saves them', async () => {
    const { store, user } = open(ALIGNED)

    await user.clear(screen.getByLabelText('French name'))
    await user.type(screen.getByLabelText('French name'), 'couronne de Castille')
    await user.clear(screen.getByLabelText('Exists from'))
    await user.type(screen.getByLabelText('Exists from'), '1037')
    await user.click(screen.getByRole('button', { name: 'OK' }))

    expect(store.getState().document.territories[0]).toMatchObject({
      name: 'couronne de Castille',
      existsFrom: 1037,
      cmsId: 16,
    })
  })

  it('still links to its page in the CMS', () => {
    open(ALIGNED)

    const link = screen.getByRole('link', { name: 'Complete its record in the CMS' })
    expect(link.getAttribute('href')).toBe('http://localhost:3100/admin/collections/territories/16')
  })
})
