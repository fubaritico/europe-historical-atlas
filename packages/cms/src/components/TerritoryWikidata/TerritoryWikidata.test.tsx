// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { TerritorySearch } from './TerritorySearch'
import { TerritoryWikidata } from './TerritoryWikidata'

import type { WikidataCandidate } from '../../wikidata/wikidataPlace'
import type { WikidataTerritory } from '../../wikidata/wikidataTerritory'
import type { LookupAnswer } from '../WikidataLookup/lookupClient'
import type { ReactNode } from 'react'

/** The form, as Payload holds it: a value by path. */
const form = vi.hoisted((): { values: Record<string, unknown>; redraw: () => void } => ({
  values: {},
  redraw: () => undefined,
}))
const client = vi.hoisted(() => ({
  fetchTerritory: vi.fn<(id: string) => Promise<LookupAnswer<WikidataTerritory>>>(),
  fetchCandidates: vi.fn<(name: string) => Promise<LookupAnswer<WikidataCandidate[]>>>(),
}))

vi.mock('../WikidataLookup/lookupClient', () => client)
vi.mock('@payloadcms/ui', () => {
  const write = (path: string, value: unknown): void => {
    form.values[path] = value
    form.redraw()
  }
  return {
    useField: ({ path }: { path: string }) => ({
      value: form.values[path],
      setValue: (value: unknown) => {
        write(path, value)
      },
    }),
    useFormFields: (select: (context: [Record<string, { value: unknown }>]) => unknown) =>
      select([
        Object.fromEntries(Object.entries(form.values).map(([path, value]) => [path, { value }])),
      ]),
    useForm: () => ({
      dispatchFields: ({ path, value }: { path: string; value: unknown }) => {
        write(path, value)
      },
      setModified: vi.fn(),
      getField: (path: string) => ({ value: form.values[path] }),
    }),
    Button: ({
      children,
      disabled,
      onClick,
      'aria-label': label,
    }: {
      children: ReactNode
      disabled?: boolean
      onClick?: () => void
      'aria-label'?: string
    }) => (
      <button type="button" disabled={disabled} onClick={onClick} aria-label={label}>
        {children}
      </button>
    ),
  }
})

const item = (id: string, description: string, from: number | null): WikidataTerritory => ({
  wikidata: id,
  name: null,
  label: 'Kingdom of Poland',
  description,
  existsFrom:
    from === null
      ? null
      : { year: from, month: null, day: null, calendar: null, circa: false, margin: null },
  existsTo: null,
  datedByDescription: false,
  vassalState: false,
  notASubject: null,
  wikipedia: { fr: null, en: 'https://en.wikipedia.org/wiki/Poland' },
})
const ITEMS: Record<string, WikidataTerritory> = {
  Q108123465: item('Q108123465', '1300–1320 confederal kingdom', null),
  Q1649871: item('Q1649871', 'Jagiellon kingdom, 1386-1569', 1386),
}

const blocks = () => (
  <>
    <TerritorySearch />
    <TerritoryWikidata />
  </>
)

/**
 * Show the two blocks over one form.
 * @param values - what the form holds
 */
function show(values: Record<string, unknown>): void {
  form.values = values
  const view = render(blocks())
  form.redraw = () => {
    view.rerender(blocks())
  }
}

beforeEach(() => {
  client.fetchTerritory.mockImplementation((id) => {
    const data = ITEMS[id]
    return Promise.resolve(
      data === undefined ? { ok: false, message: 'Wikidata ne répond pas.' } : { ok: true, data }
    )
  })
})
afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

/**
 * Search the name and choose the kingdom of 1385–1569.
 */
async function chooseJagiellon(): Promise<void> {
  client.fetchCandidates.mockResolvedValue({
    ok: true,
    data: [{ id: 'Q1649871', label: 'Royaume de Pologne', description: '1385 à 1569' }],
  })
  show({ name: 'royaume de Pologne' })
  await userEvent.click(screen.getByRole('button', { name: 'Chercher dans Wikidata' }))
  await userEvent.click(await screen.findByRole('button', { name: /1385 à 1569/ }))
}

describe('TerritoryWikidata', () => {
  it('says what the id names, and writes nothing', async () => {
    show({ name: 'royaume de Pologne', wikidata: 'Q108123465' })
    expect(await screen.findByText(/1300–1320 confederal kingdom/)).toBeTruthy()
    expect(screen.getByText('Wikidata ne donne pas ses dates.')).toBeTruthy()
    expect(form.values).toEqual({ name: 'royaume de Pologne', wikidata: 'Q108123465' })
  })

  it('asks nothing for an empty id', () => {
    show({ name: 'royaume de Pologne' })
    expect(screen.queryByText('Lecture de Wikidata…')).toBeNull()
    expect(client.fetchTerritory).not.toHaveBeenCalled()
  })

  it('drops the answer of the former id as soon as the id changes', async () => {
    show({ wikidata: 'Q108123465' })
    await screen.findByText(/confederal/)
    form.values.wikidata = 'Q1649871'
    form.redraw()
    expect(screen.queryByText(/confederal/)).toBeNull()
    expect(await screen.findByText(/Jagiellon/)).toBeTruthy()
  })

  it('fills a date on a click alone', async () => {
    show({ wikidata: 'Q1649871' })
    const take = await screen.findByRole('button', { name: /Reprendre « Existe depuis »/ })
    expect(form.values['existsFrom.year']).toBeUndefined()
    await userEvent.click(take)
    expect(form.values['existsFrom.year']).toBe(1386)
    expect(screen.getByRole('button', { name: /D’accord « Existe depuis »/ })).toBeTruthy()
  })

  it('warns of an id that is a person, and proposes nothing from it', async () => {
    client.fetchTerritory.mockResolvedValue({
      ok: true,
      data: { ...item('Q822270', 'vicomte de Carcassonne', 1074), notASubject: 'person' },
    })
    show({ wikidata: 'Q822270' })
    expect(await screen.findByText(/Q822270 est une personne, pas un territoire/)).toBeTruthy()
    expect(screen.queryByRole('button', { name: /Reprendre/ })).toBeNull()
  })

  it('says a failure, and reads again on demand', async () => {
    show({ wikidata: 'Q1649871' })
    client.fetchTerritory.mockResolvedValueOnce({ ok: false, message: 'Wikidata ne répond pas.' })
    await screen.findByText('Wikidata ne répond pas.')
    await userEvent.click(screen.getByRole('button', { name: 'Réessayer' }))
    expect(await screen.findByText(/Jagiellon/)).toBeTruthy()
  })

  it('searches the name, and puts the id and the dates of the item chosen in the form', async () => {
    client.fetchCandidates.mockResolvedValue({
      ok: true,
      data: [{ id: 'Q1649871', label: 'Royaume de Pologne', description: '1385 à 1569' }],
    })
    show({ name: 'royaume de Pologne', wikidata: 'Q108123465' })
    await userEvent.click(screen.getByRole('button', { name: 'Chercher dans Wikidata' }))
    await userEvent.click(await screen.findByRole('button', { name: /1385 à 1569/ }))
    expect(client.fetchCandidates).toHaveBeenCalledWith('royaume de Pologne')
    await waitFor(() => {
      expect(form.values).toMatchObject({ wikidata: 'Q1649871', 'existsFrom.year': 1386 })
    })
    // The name is the contributor's, and Wikidata gives no end here: both stay
    expect(form.values.name).toBe('royaume de Pologne')
    expect(form.values['existsTo.year']).toBeUndefined()
    expect(screen.getByText('Rempli depuis Q1649871 : l’identifiant, le début.')).toBeTruthy()
    expect(screen.queryByRole('button', { name: /1385 à 1569/ })).toBeNull()
  })

  it('keeps a date already entered when an item is chosen, and offers « Reprendre » beside it', async () => {
    client.fetchCandidates.mockResolvedValue({
      ok: true,
      data: [{ id: 'Q1649871', label: 'Royaume de Pologne', description: '1385 à 1569' }],
    })
    show({ name: 'royaume de Pologne', 'existsFrom.year': 1385 })
    await userEvent.click(screen.getByRole('button', { name: 'Chercher dans Wikidata' }))
    await userEvent.click(await screen.findByRole('button', { name: /1385 à 1569/ }))
    expect(await screen.findByText(/Existe depuis : 1386.*la fiche dit : 1385/)).toBeTruthy()
    expect(form.values['existsFrom.year']).toBe(1385)
    await userEvent.click(screen.getByRole('button', { name: /Reprendre « Existe depuis »/ }))
    expect(form.values['existsFrom.year']).toBe(1386)
  })

  it('fills no date when another id was typed while the item was read', async () => {
    let answer: (read: LookupAnswer<WikidataTerritory>) => void = () => undefined
    client.fetchTerritory.mockReturnValue(
      new Promise((resolve) => {
        answer = resolve
      })
    )
    await chooseJagiellon()
    form.values.wikidata = 'Q90'
    answer({ ok: true, data: item('Q1649871', 'Jagiellon kingdom', 1386) })
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Chercher dans Wikidata' })).toBeTruthy()
    })
    expect(form.values['existsFrom.year']).toBeUndefined()
  })

  it('fills no date from an item that is no territory', async () => {
    client.fetchTerritory.mockResolvedValue({
      ok: true,
      data: { ...item('Q1649871', 'a person', 1386), notASubject: 'person' },
    })
    await chooseJagiellon()
    expect(await screen.findByText('Rempli depuis Q1649871 : l’identifiant.')).toBeTruthy()
    expect(form.values['existsFrom.year']).toBeUndefined()
  })

  it('says the dates were not read when Wikidata fails after the choice', async () => {
    client.fetchTerritory.mockResolvedValue({ ok: false, message: 'Wikidata ne répond pas.' })
    await chooseJagiellon()
    expect(await screen.findByText(/Les dates n’ont pas été lues/)).toBeTruthy()
  })

  it('says a search that failed', async () => {
    client.fetchCandidates.mockResolvedValue({ ok: false, message: 'L’outil ne répond pas.' })
    show({ name: 'royaume de Pologne' })
    await userEvent.click(screen.getByRole('button', { name: 'Chercher dans Wikidata' }))
    expect(await screen.findByText('L’outil ne répond pas.')).toBeTruthy()
  })

  it.each([
    [{ name: ' ' }, 'Écrivez d’abord un nom.'],
    [{ name: 'Xyz' }, 'Aucun élément Wikidata pour « Xyz ».'],
  ])('says why there is no choice for %o', async (values, sentence) => {
    client.fetchCandidates.mockResolvedValue({ ok: true, data: [] })
    show(values)
    await userEvent.click(screen.getByRole('button', { name: 'Chercher dans Wikidata' }))
    expect(await screen.findByText(sentence)).toBeTruthy()
  })
})
