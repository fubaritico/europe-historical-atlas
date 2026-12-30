import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { cloneYearDocument } from '@europe-historical-atlas/core/data/yearDocument'

import { describeDrawingTarget } from '../../../../state/drawingTarget'
import { openEmptyYear } from '../../../../state/openEmptyYear'
import { createCartographerStore } from '../../../../state/store'
import { UNFRAMED } from '../../../../viewport/viewport'
import { renderInEnglish } from '../../../testing/renderInEnglish'

import { TerritoryDialog } from './TerritoryDialog'

import type { YearTerritory } from '@europe-historical-atlas/core/data/yearFormat'

/** A Wikidata source that knows nothing — the form's panel stays quiet (CARTO-243). */
const NO_WIKIDATA = { read: () => Promise.resolve({ found: new Map(), unknown: [] }) }

const STEP = { kind: 'create-territory', label: 'create territory' }

const EMPIRE: YearTerritory = {
  id: 'hre',
  name: 'Holy Roman Empire',
  rank: 'empire',
  status: 'country',
  suzerain: null,
  existsFrom: 962,
  existsTo: null,
  colour: null,
  wikidata: null,
}

function openDialog() {
  const store = createCartographerStore({
    edition: { document: openEmptyYear(1100), clone: cloneYearDocument },
    viewport: { viewport: UNFRAMED },
  })
  const onClose = vi.fn()
  renderInEnglish(
    <TerritoryDialog store={store} editing={null} isOpen onClose={onClose} wikidata={NO_WIKIDATA} />
  )
  return { store, onClose, user: userEvent.setup() }
}

const field = (name: string) => screen.getByLabelText<HTMLInputElement>(name)

describe('TerritoryDialog', () => {
  describe('happy path', () => {
    // s02 — "validating the form hands me the Pen": created with no territory, aimed at, Pen in hand.
    it('creates the territory, aims the Pen at it and closes', async () => {
      const { store, onClose, user } = openDialog()
      await user.type(field('French name'), 'Reaume de France')
      await user.click(screen.getByRole('button', { name: 'OK' }))

      const state = store.getState()
      expect(state.document.territories.map((territory) => territory.id)).toEqual([
        'reaume-de-france',
      ])
      expect(state.tool).toBe('draw')
      expect(describeDrawingTarget(state.document, state.target)?.name).toBe('Reaume de France')
      expect(onClose).toHaveBeenCalledOnce()
    })

    it('proposes the id from the name as it is typed', async () => {
      const { user } = openDialog()
      await user.type(field('French name'), 'Bohême')
      expect(field('Id').value).toBe('boheme')
    })
  })

  describe('variants', () => {
    // H-31: proposed, then the author's.
    it('keeps the id the author wrote', async () => {
      const { store, user } = openDialog()
      await user.type(field('French name'), 'Reaume')
      await user.clear(field('Id'))
      await user.type(field('Id'), 'fr-couronne')
      await user.type(field('French name'), ' de France')
      await user.click(screen.getByRole('button', { name: 'OK' }))
      expect(store.getState().document.territories[0]?.id).toBe('fr-couronne')
    })

    it('records a rank chosen from its list', async () => {
      const { store, user } = openDialog()
      await user.type(field('French name'), 'France')
      await user.click(screen.getByRole('button', { name: 'Rank' }))
      await user.click(screen.getByRole('option', { name: 'kingdom' }))
      await user.click(screen.getByRole('button', { name: 'OK' }))
      expect(store.getState().document.territories[0]?.rank).toBe('kingdom')
    })

    // s02 — "explicit when given": the hex typed in the field, applied on Enter, reaches the file as #rrggbb.
    it('records a colour chosen in the field', async () => {
      const { store, user } = openDialog()
      await user.type(field('French name'), 'France')
      // By role: the hex input is named through `aria-labelledby` (itself + the field's label), which
      // `getByLabelText` does not compose — the accessible name does.
      await user.type(screen.getByRole('textbox', { name: 'Hex color Colour' }), '6699cc{Enter}')
      // Enter applies the hex and nothing more: inside a <form> it would otherwise create the territory.
      expect(store.getState().document.territories).toHaveLength(0)
      await user.click(screen.getByRole('button', { name: 'OK' }))
      expect(store.getState().document.territories[0]?.colour).toBe('#6699cc')
    })

    // 0.5.0: a complete hex previews live, so a colour typed and never confirmed with Enter still
    // reaches the file — the author who types a hex and presses OK has chosen it.
    it('records a colour typed without Enter', async () => {
      const { store, user } = openDialog()
      await user.type(field('French name'), 'France')
      await user.type(screen.getByRole('textbox', { name: 'Hex color Colour' }), '#6699cc')
      await user.click(screen.getByRole('button', { name: 'OK' }))
      expect(store.getState().document.territories[0]?.colour).toBe('#6699cc')
    })

    // s02 — "I leave the colour on automatic": nothing touched, the palette decides.
    it('leaves the colour automatic when it is not touched', async () => {
      const { store, user } = openDialog()
      await user.type(field('French name'), 'France')
      await user.click(screen.getByRole('button', { name: 'OK' }))
      expect(store.getState().document.territories[0]?.colour).toBeNull()
    })

    it('names the step after the territory, for {History}', async () => {
      const { store, user } = openDialog()
      await user.type(field('French name'), 'France')
      await user.click(screen.getByRole('button', { name: 'OK' }))
      expect(store.getState().rows.at(-1)?.label).toBe('create France')
    })
  })

  describe('managed errors', () => {
    it('refuses an id the year already holds, beside the id, and creates nothing', async () => {
      const { store, onClose, user } = openDialog()
      store.getState().createTerritory(EMPIRE, STEP)
      await user.type(field('French name'), 'Empire')
      await user.clear(field('Id'))
      await user.type(field('Id'), 'hre')
      await user.click(screen.getByRole('button', { name: 'OK' }))

      expect(screen.getByText('This id is already used in this year.')).toBeTruthy()
      expect(store.getState().document.territories).toHaveLength(1)
      expect(store.getState().target).toBeNull()
      expect(onClose).not.toHaveBeenCalled()
    })

    // The second line: the form checked the ids it knew, the document refuses anyway (an edit landed in
    // between). Nothing may be aimed at — the trap is aiming before reading createTerritory's answer.
    it('aims at nothing when the document refuses what the form accepted', async () => {
      const { store, onClose, user } = openDialog()
      store.setState({
        createTerritory: (territory) => {
          // The edit that landed in between: the id is now the document's.
          store.getState().document.territories.push({ ...territory })
          return false
        },
      })
      await user.type(field('French name'), 'France')
      await user.click(screen.getByRole('button', { name: 'OK' }))

      expect(screen.getByText('This id is already used in this year.')).toBeTruthy()
      expect(store.getState().target).toBeNull()
      expect(store.getState().tool).toBe('navigate')
      expect(onClose).not.toHaveBeenCalled()
    })

    // Any refusal other than a taken id — a chain of homage too deep — the suzerain list never offers:
    // a defect, said loudly, and not blamed on the id field.
    it('says a refusal with the id still free as a defect, beside no field, aiming at nothing', async () => {
      const error = vi.spyOn(console, 'error').mockImplementation(() => undefined)
      const { store, onClose, user } = openDialog()
      store.setState({ createTerritory: () => false })
      await user.type(field('French name'), 'France')
      await user.click(screen.getByRole('button', { name: 'OK' }))

      expect(screen.queryByText('This id is already used in this year.')).toBeNull()
      expect(error).toHaveBeenCalledWith(expect.stringContaining('refused to create "france"'))
      expect(store.getState().target).toBeNull()
      expect(onClose).not.toHaveBeenCalled()
      error.mockRestore()
    })

    it('refuses an empty form and says what is missing', async () => {
      const { store, user } = openDialog()
      await user.click(screen.getByRole('button', { name: 'OK' }))
      expect(screen.getByText('A territory needs a name.')).toBeTruthy()
      expect(store.getState().document.territories).toHaveLength(0)
    })
  })

  describe('unmanaged errors', () => {
    // The trap of a form: a button with no type submits. The cross must close, never create.
    it('closes on the cross without creating, even with a valid name typed', async () => {
      const { store, onClose, user } = openDialog()
      await user.type(field('French name'), 'France')
      await user.click(screen.getByRole('button', { name: 'Close' }))
      expect(store.getState().document.territories).toHaveLength(0)
      expect(onClose).toHaveBeenCalledOnce()
    })
  })

  describe('edge cases', () => {
    // Its form lists every territory of the year: closed, it was worked out again at each panel docked (2026-12-29).
    it('holds no form while closed', () => {
      const store = createCartographerStore({
        edition: { document: openEmptyYear(1100), clone: cloneYearDocument },
        viewport: { viewport: UNFRAMED },
      })
      renderInEnglish(
        <TerritoryDialog
          store={store}
          editing={null}
          isOpen={false}
          onClose={vi.fn()}
          wikidata={NO_WIKIDATA}
        />
      )
      expect(document.querySelector('dialog')?.childElementCount).toBe(0)
    })

    it('cancels without creating, and opens blank the next time', async () => {
      const { store, onClose, user } = openDialog()
      await user.type(field('French name'), 'France')
      await user.click(screen.getByRole('button', { name: 'Cancel' }))
      expect(store.getState().document.territories).toHaveLength(0)
      expect(onClose).toHaveBeenCalledOnce()
      expect(field('French name').value).toBe('')
    })

    it('offers the territories of the year as suzerains', async () => {
      const { store, user } = openDialog()
      store.getState().createTerritory(EMPIRE, STEP)
      await user.type(field('French name'), 'Duchy of Lorraine')
      await user.type(screen.getByRole('combobox', { name: 'Suzerain' }), 'holy')
      await user.click(await screen.findByRole('option', { name: 'Holy Roman Empire' }))
      await user.click(screen.getByRole('button', { name: 'OK' }))
      expect(store.getState().document.territories[1]?.suzerain).toBe('hre')
    })

    it('removes the suzerain with its cross, announces none, and hands the focus to the field', async () => {
      // Review A11Y-001 / A11Y-010 / QUAL-001: the cross unmounts with the suzerain it removes.
      const { store, user } = openDialog()
      store.getState().createTerritory(EMPIRE, STEP)
      await user.type(field('French name'), 'Duchy of Lorraine')
      await user.type(screen.getByRole('combobox', { name: 'Suzerain' }), 'holy')
      await user.click(await screen.findByRole('option', { name: 'Holy Roman Empire' }))
      await user.click(
        screen.getByRole('button', { name: 'Remove the suzerain Holy Roman Empire' })
      )
      expect(document.querySelector('.suzerain-field__held [role="status"]')?.textContent).toBe(
        'none'
      )
      expect(document.activeElement).toBe(screen.getByRole('combobox', { name: 'Suzerain' }))
      await user.click(screen.getByRole('button', { name: 'OK' }))
      expect(store.getState().document.territories[1]?.suzerain).toBeNull()
    })

    it('says no territory matches a name nobody bears', async () => {
      const { store, user } = openDialog()
      store.getState().createTerritory(EMPIRE, STEP)
      await user.type(screen.getByRole('combobox', { name: 'Suzerain' }), 'zzz')
      expect(await screen.findByText('No territory of the map matches')).toBeTruthy()
    })

    it('chooses the suzerain from the keyboard, the typed letters filtering the list', async () => {
      // CARTO-241: about 150 territories in 1100 — typing narrows them, the arrows and enter choose.
      const { store, user } = openDialog()
      store.getState().createTerritory(EMPIRE, STEP)
      await user.type(field('French name'), 'Duchy of Lorraine')
      await user.type(screen.getByRole('combobox', { name: 'Suzerain' }), 'emp')
      await user.keyboard('{ArrowDown}{Enter}')
      expect(screen.getByText('Holy Roman Empire')).toBeTruthy()
      await user.click(screen.getByRole('button', { name: 'OK' }))
      expect(store.getState().document.territories[1]?.suzerain).toBe('hre')
    })
  })
})
