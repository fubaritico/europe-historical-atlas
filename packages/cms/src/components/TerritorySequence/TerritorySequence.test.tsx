// @vitest-environment jsdom
import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { TerritorySequence } from './TerritorySequence'

import type { UnderAnswer } from './utils/attachUnderClient'
import type { CityUnder, ElementsAnswer, ListedElement, ReadAnswer } from './utils/sequenceClient'
import type { TrashAnswer } from './utils/trashElement'
import type { ReactNode } from 'react'

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }))
const page = vi.hoisted((): { id: number | undefined } => ({ id: 9 }))
const reads = vi.hoisted(() => ({
  readElements: vi.fn<() => Promise<ElementsAnswer>>(),
  readCitiesUnder: vi.fn<() => Promise<ReadAnswer<CityUnder>>>(),
}))
const attachUnderClient = vi.hoisted(() => vi.fn<() => Promise<UnderAnswer>>())
const trashElement = vi.hoisted(() => vi.fn<(element: number) => Promise<TrashAnswer>>())
const asked = vi.hoisted(() => ({ slug: '' }))
const drawers = vi.hoisted(() => ({
  opened: [] as unknown[],
  saves: [] as (() => void)[],
  deletes: [] as (() => void)[],
}))

vi.mock('@payloadcms/ui', () => ({
  toast,
  useDocumentInfo: () => ({ id: page.id }),
  useConfig: () => ({ config: { routes: { admin: '/admin' } } }),
  // Payload's drawer, reduced to its toggler; its `onSave` kept, so a test can say an element was saved
  useDocumentDrawer: (options: unknown) => [
    ({ onSave, onDelete }: { onSave: () => void; onDelete?: () => void }) => {
      drawers.saves.push(onSave)
      if (onDelete !== undefined) drawers.deletes.push(onDelete)
      return null
    },
    ({
      children,
      className,
      'aria-label': ariaLabel,
    }: {
      children: ReactNode
      className?: string
      'aria-label'?: string
    }) => (
      <button
        type="button"
        className={className}
        aria-label={ariaLabel}
        onClick={() => {
          drawers.opened.push(options)
        }}
      >
        {children}
      </button>
    ),
    {
      closeDrawer: vi.fn(),
      openDrawer: () => {
        drawers.opened.push(options)
      },
    },
  ],
  RelationshipInput: ({
    label,
    onChange,
  }: {
    label: string
    onChange: (value: { relationTo: string; value: number }[]) => void
  }) => (
    <input
      aria-label={label}
      onChange={(event) => {
        onChange(
          event.target.value
            .split(',')
            .filter((id) => id !== '')
            .map((id) => ({ relationTo: 'places', value: Number(id) }))
        )
      }}
    />
  ),
  useModal: () => ({
    openModal: (slug: string) => {
      asked.slug = slug
    },
  }),
  // Payload's question, reduced to its sentence and its answer; always there, told apart by its slug
  ConfirmationModal: ({
    modalSlug,
    body,
    confirmLabel,
    onConfirm,
  }: {
    modalSlug: string
    body: string
    confirmLabel: string
    onConfirm: () => Promise<void>
  }) => (
    <div role="dialog" data-slug={modalSlug}>
      <p>{body}</p>
      <button type="button" onClick={() => void onConfirm()}>
        {confirmLabel}
      </button>
    </div>
  ),
  Button: ({
    children,
    disabled,
    onClick,
    extraButtonProps,
  }: {
    children: ReactNode
    disabled?: boolean
    onClick?: () => void
    extraButtonProps?: { 'aria-label'?: string }
  }) => (
    <button type="button" disabled={disabled} onClick={onClick} {...extraButtonProps}>
      {children}
    </button>
  ),
}))
vi.mock('./utils/sequenceClient', () => reads)
vi.mock('./utils/attachUnderClient', () => ({ attachUnderClient }))
vi.mock('./utils/trashElement', () => ({ trashElement }))

/** The duché de Bretagne: sovereign, then under the royaume de France. */
const BRETAGNE: ListedElement[] = [
  {
    id: 1,
    label: 'duché de Bretagne — souverain (939)',
    answersTo: 'sovereign',
    suzerainName: null,
    nature: 'effective',
    start: 939,
    end: null,
    persons: 3,
  },
  {
    id: 2,
    label: 'duché de Bretagne → royaume de France (de fait, 1213)',
    answersTo: 'suzerain',
    suzerainName: 'royaume de France',
    nature: 'effective',
    start: 1213,
    end: null,
    persons: 0,
  },
]

/** Its cities. */
const CITIES: CityUnder[] = [
  { id: 4, title: 'Nantes — 1400', year: 1400 },
  { id: 5, title: 'Rennes — 1400', year: 1400 },
]

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
  page.id = 9
  drawers.opened = []
  drawers.saves = []
  drawers.deletes = []
})

/** Both reads answer the Bretagne. */
function bretagne() {
  reads.readElements.mockResolvedValue({ ok: true, rows: BRETAGNE, unreadable: [] })
  reads.readCitiesUnder.mockResolvedValue({ ok: true, rows: CITIES })
}

/**
 * Click « Supprimer » on the royaume de France's line.
 * @returns the question it opened
 */
async function askToRemove(): Promise<HTMLElement> {
  const name = 'Supprimer : royaume de France, depuis 1213'
  await userEvent.click(await screen.findByRole('button', { name }))
  const question = screen.getAllByRole('dialog').find((each) => each.dataset.slug === asked.slug)
  if (question === undefined) throw new Error('no question opened')
  return question
}

describe('TerritorySequence', () => {
  describe('happy path', () => {
    it('lists the elements in order, each with the years it covers, and the cities by year', async () => {
      bretagne()
      render(<TerritorySequence />)
      const list = await screen.findByRole('list', { name: 'Ses éléments, dans l’ordre' })
      // Years, what is above, the nature — the territory's own name not repeated on its page
      expect(
        [...list.children].map((line) => [...line.children].slice(0, 3).map((c) => c.textContent))
      ).toEqual([
        ['de 939 à 1212', 'souverain', '3 personnes'],
        ['depuis 1213', 'royaume de France', 'de fait'],
      ])
      expect(screen.getByText('sans fin connue')).toBeTruthy()
      expect(screen.getByText(/^Les suzerains de ce territoire au fil du temps/)).toBeTruthy()
      expect(screen.getByText('1400 — 2 villes')).toBeTruthy()
      expect(screen.getByRole('link', { name: 'Nantes — 1400' }).getAttribute('href')).toBe(
        '/admin/collections/place-periods/4'
      )
      expect(reads.readElements).toHaveBeenCalledWith(9)
    })

    it('attaches the cities chosen at the year proposed, says each, and reads the page again', async () => {
      bretagne()
      attachUnderClient.mockResolvedValue({
        ok: true,
        results: [{ place: 7, name: 'Vannes', result: 'created', sheet: 8 }],
      })
      render(<TerritorySequence />)
      await waitFor(() => {
        expect(screen.getByRole<HTMLInputElement>('textbox', { name: 'Année' }).value).toBe('1400')
      })
      await userEvent.type(screen.getByRole('textbox', { name: 'Villes' }), '7')
      await userEvent.click(screen.getByRole('button', { name: 'Rattacher' }))
      expect(
        await screen.findByText('Vannes : fiche créée sous l’autorité de ce territoire.')
      ).toBeTruthy()
      expect(attachUnderClient).toHaveBeenCalledWith(9, 1400, [7])
      expect(reads.readElements).toHaveBeenCalledTimes(2)
    })
  })

  describe('variants', () => {
    it('opens a new element with the territory already chosen, and reads again once it is saved', async () => {
      bretagne()
      render(<TerritorySequence />)
      // The stand-in's toggler is a new component at each render: clicked once the page has read its rows
      await screen.findByRole('list', { name: 'Ses éléments, dans l’ordre' })
      await userEvent.click(screen.getByRole('button', { name: 'Ajouter un élément' }))
      expect(drawers.opened).toEqual([{ collectionSlug: 'authority-elements' }])
      drawers.saves.at(-1)?.()
      await waitFor(() => {
        expect(reads.readElements).toHaveBeenCalledTimes(2)
      })
    })

    // CMS-845: the bar of the frieze and « Modifier » of the line open the same element
    it.each(['Ouvrir', 'Modifier'])(
      'opens an element by « %s », in its drawer',
      async (gesture) => {
        bretagne()
        render(<TerritorySequence />)
        const name = `${gesture} : royaume de France, depuis 1213`
        await userEvent.click(await screen.findByRole('button', { name }))
        expect(drawers.opened).toEqual([{ collectionSlug: 'authority-elements', id: 2 }])
      }
    )

    it('asks before it removes an element, then puts it in the bin and reads again', async () => {
      bretagne()
      trashElement.mockResolvedValue({ ok: true })
      render(<TerritorySequence />)
      const question = await askToRemove()
      expect(question.textContent).toContain('duché de Bretagne → royaume de France')
      // Mutation: removed at the first click, the question never waited for
      expect(trashElement).not.toHaveBeenCalled()
      reads.readElements.mockResolvedValue({
        ok: true,
        rows: BRETAGNE.slice(0, 1),
        unreadable: [],
      })
      await userEvent.click(within(question).getByRole('button', { name: 'Supprimer' }))
      expect(trashElement).toHaveBeenCalledWith(2)
      await waitFor(() => {
        expect(reads.readElements).toHaveBeenCalledTimes(2)
      })
      expect(toast.success).toHaveBeenCalledWith('L’élément est à la corbeille.')
      await waitFor(() => {
        expect(document.activeElement?.textContent).toBe('Sous l’autorité de')
      })
    })

    it('reads again once an element is removed from its own drawer', async () => {
      bretagne()
      render(<TerritorySequence />)
      await screen.findByRole('list', { name: 'Ses éléments, dans l’ordre' })
      drawers.deletes.at(-1)?.()
      await waitFor(() => {
        expect(reads.readElements).toHaveBeenCalledTimes(2)
      })
    })

    // Review QUAL-001: a band remounted at a save loses the drawer it was opened in
    it('keeps the same bar when a save moves its element to another lane', async () => {
      bretagne()
      const { container } = render(<TerritorySequence />)
      const name = 'Ouvrir : royaume de France, depuis 1213'
      const before = (await screen.findByRole('button', { name })).parentElement
      const [sovereign, france] = BRETAGNE
      if (sovereign === undefined || france === undefined) throw new Error('fixture: two elements')
      // The first lasts past the second's start: the second goes to the lane below
      const homage: ListedElement = { ...sovereign, nature: 'homage' }
      reads.readElements.mockResolvedValue({ ok: true, rows: [homage, france], unreadable: [] })
      drawers.saves.at(-1)?.()
      await waitFor(() => {
        const lanes = container.querySelector<HTMLElement>('.territory-sequence__lanes')
        expect(lanes?.style.getPropertyValue('--lanes')).toBe('2')
      })
      expect(screen.getByRole('button', { name }).parentElement).toBe(before)
    })

    it('says why an element was not removed, and leaves the list as it is', async () => {
      bretagne()
      trashElement.mockResolvedValue({ ok: false, message: 'Refusé.' })
      render(<TerritorySequence />)
      const question = await askToRemove()
      await userEvent.click(within(question).getByRole('button', { name: 'Supprimer' }))
      await waitFor(() => {
        expect(toast.error).toHaveBeenCalledWith('Refusé.')
      })
      expect(reads.readElements).toHaveBeenCalledOnce()
    })
  })

  describe('variants', () => {
    it('takes a year typed in place of the one proposed', async () => {
      bretagne()
      attachUnderClient.mockResolvedValue({ ok: true, results: [] })
      render(<TerritorySequence />)
      await screen.findByRole('list', { name: 'Ses éléments, dans l’ordre' })
      const year = screen.getByRole('textbox', { name: 'Année' })
      await userEvent.clear(year)
      await userEvent.type(year, '1350')
      await userEvent.type(screen.getByRole('textbox', { name: 'Villes' }), '7')
      await userEvent.click(screen.getByRole('button', { name: 'Rattacher' }))
      await waitFor(() => {
        expect(attachUnderClient).toHaveBeenCalledWith(9, 1350, [7])
      })
    })

    it('greys « Rattacher » while an attachment runs, and sends it once (review QUAL-004)', async () => {
      bretagne()
      let answer: (value: UnderAnswer) => void = () => undefined
      attachUnderClient.mockReturnValue(
        new Promise((resolve) => {
          answer = resolve
        })
      )
      render(<TerritorySequence />)
      await screen.findByRole('list', { name: 'Ses éléments, dans l’ordre' })
      await userEvent.type(screen.getByRole('textbox', { name: 'Villes' }), '7')
      await userEvent.click(screen.getByRole('button', { name: 'Rattacher' }))
      const running = screen.getByRole<HTMLButtonElement>('button', { name: 'Rattachement…' })
      expect(running.disabled).toBe(true)
      await userEvent.click(running)
      answer({ ok: true, results: [] })
      await screen.findByRole('button', { name: 'Rattacher' })
      expect(attachUnderClient).toHaveBeenCalledOnce()
    })
  })

  describe('managed errors', () => {
    it('says the elements it cannot read, by their number, beside those it shows', async () => {
      reads.readElements.mockResolvedValue({ ok: true, rows: BRETAGNE, unreadable: [3, 7] })
      reads.readCitiesUnder.mockResolvedValue({ ok: true, rows: CITIES })
      render(<TerritorySequence />)
      expect((await screen.findByRole('alert')).textContent).toBe(
        'Éléments illisibles, non montrés : n° 3, n° 7. Ouvrez « Sous l’autorité de » pour les corriger.'
      )
      expect(screen.getByRole('list', { name: 'Ses éléments, dans l’ordre' })).toBeTruthy()
    })

    it('says a failed read in place of the list, the other block still shown', async () => {
      reads.readElements.mockResolvedValue({
        ok: false,
        message: 'Lecture impossible (500) : rechargez la page.',
      })
      reads.readCitiesUnder.mockResolvedValue({ ok: true, rows: [] })
      render(<TerritorySequence />)
      expect((await screen.findByRole('alert')).textContent).toBe(
        'Lecture impossible (500) : rechargez la page.'
      )
      expect(screen.getByText('Aucune ville n’est sous son autorité.')).toBeTruthy()
    })

    it('says the refusal of an attachment in an error toast, the choice kept', async () => {
      bretagne()
      attachUnderClient.mockResolvedValue({ ok: false, message: 'Aucun élément…' })
      render(<TerritorySequence />)
      await userEvent.type(await screen.findByRole('textbox', { name: 'Villes' }), '7')
      await userEvent.click(screen.getByRole('button', { name: 'Rattacher' }))
      await waitFor(() => {
        expect(toast.error).toHaveBeenCalledWith('Aucun élément…')
      })
      expect(reads.readElements).toHaveBeenCalledOnce()
    })

    it('asks to save the territory first, before it exists', () => {
      page.id = undefined
      render(<TerritorySequence />)
      expect(screen.getByText(/Enregistrez d’abord le territoire/)).toBeTruthy()
      expect(reads.readElements).not.toHaveBeenCalled()
    })
  })

  // L4: N/A — the reads and the attachment never reject: every failure is turned into its answer
  // (`territorySequenceUtils.test.ts`).

  describe('edge cases', () => {
    it('says a territory with no element and no city, and keeps « Rattacher » greyed without a year', async () => {
      reads.readElements.mockResolvedValue({ ok: true, rows: [], unreadable: [] })
      reads.readCitiesUnder.mockResolvedValue({ ok: true, rows: [] })
      render(<TerritorySequence />)
      expect(await screen.findByText(/Aucun élément : on ne sait pas encore/)).toBeTruthy()
      await userEvent.type(screen.getByRole('textbox', { name: 'Villes' }), '7')
      expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Rattacher' }).disabled).toBe(
        true
      )
    })
  })
})
