import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'

import { sharedBorderDocument } from '@europe-historical-atlas/core/editor/documentFixtures'

import { testStore } from '../../../canvas/testGestureContext'
import { renderInEnglish } from '../../testing/renderInEnglish'

import { OverridesPanel } from './OverridesPanel'

import type { YearDocument } from '@europe-historical-atlas/core/data/yearDocument'

/*
 * The binding, not the view: `internal/OverridesList.test.tsx` proves the bin reports its row with a spy;
 * here a real store proves the row's kind and index reach `clearOverride` — the right override goes, and
 * only it (QUAL-005).
 *
 * France holds the ring 0 1 2 3, the Empire 1 4 5 2.
 */

/**
 * Open a list of {Line}'s grid by its label and choose one of its options (the dev's mockup of 2026-12-08: the pattern
 * and the weight are lists).
 * @param user - the user
 * @param label - the list's label, its trigger's name
 * @param option - the option's name
 * @param scope - where the list is, the screen or a dialogue
 */
async function choose(
  user: ReturnType<typeof userEvent.setup>,
  label: string,
  option: string,
  scope: Pick<typeof screen, 'getByRole'> = screen
): Promise<void> {
  await user.click(scope.getByRole('button', { name: label }))
  await user.click(screen.getByRole('option', { name: option }))
}

/**
 * The option a list of {Line}'s grid shows as chosen.
 * @param label - the list's label
 * @param scope - where the list is
 * @returns its trigger's text
 */
function shown(label: string, scope: Pick<typeof screen, 'getByRole'> = screen): string {
  return scope.getByRole('button', { name: label }).textContent ?? ''
}

/**
 * Mount the panel over a real store on the shared-border document, after dressing it.
 * @param dress - what to override before the store opens
 * @returns the store and a user
 */
function mount(dress: (document: YearDocument) => void = () => undefined) {
  const document = sharedBorderDocument()
  dress(document)
  const store = testStore(document)
  renderInEnglish(<OverridesPanel store={store} />)
  return { store, user: userEvent.setup() }
}

/**
 * Two run overrides — 0–1 dotted, 2–3 double — and a dashed pair between France and the Empire.
 * @param document - the document, edited in place
 */
function dressThree(document: YearDocument) {
  document.runs.push(
    { run: [0, 1], hand: 'dotted', source: null, note: null },
    { run: [2, 3], hand: 'double', source: null, note: null }
  )
  document.pairs.push({
    between: ['fr-couronne', 'hre'],
    type: 'indefinite',
    hand: 'dashed',
    source: null,
    note: null,
  })
}

/**
 * The element at a place of a list, or a failed test.
 * @param list - the elements
 * @param at - the place
 * @returns the element
 */
function nth(list: readonly HTMLElement[], at: number): HTMLElement {
  const found = list[at]
  if (found === undefined) throw new Error(`no element at ${String(at)}`)
  return found
}

describe('OverridesPanel', () => {
  describe('happy path', () => {
    it('lists a stretch override and removes it from the store on the bin, recorded as clear-override', async () => {
      const { store, user } = mount((document) => {
        document.runs.push({ run: [1, 2], hand: 'dotted', source: null, note: null })
      })
      expect(screen.getByText('Override 1 - normal')).toBeDefined()
      await user.click(screen.getByRole('button', { name: /^Delete/ }))
      expect(store.getState().document.runs).toEqual([])
      expect(store.getState().rows.at(-1)?.kind).toBe('clear-override')
      expect(store.getState().rows.at(-1)?.label).toBe('clear Override 1')
    })
  })

  describe('variants', () => {
    it('clears the second stretch override only, the first and the pair kept', async () => {
      const { store, user } = mount(dressThree)
      await user.click(nth(screen.getAllByRole('button', { name: /^Delete/ }), 1))
      expect(store.getState().document.runs.map((override) => override.hand)).toEqual(['dotted'])
      expect(store.getState().document.pairs.map((pair) => pair.hand)).toEqual(['dashed'])
    })

    it('clears the pair override only, both stretches kept', async () => {
      const { store, user } = mount(dressThree)
      await user.click(nth(screen.getAllByRole('button', { name: /^Delete/ }), 2))
      expect(store.getState().document.pairs).toEqual([])
      expect(store.getState().document.runs.map((override) => override.hand)).toEqual([
        'dotted',
        'double',
      ])
    })
  })

  describe('managed errors', () => {
    // s13, *When an override goes stale*: a stretch no ring holds is still the author's decision.
    it('lists an orphaned stretch override and clears it from the store', async () => {
      const { store, user } = mount((document) => {
        document.runs.push({ run: [4, 0], hand: 'dotted', source: null, note: null })
      })
      expect(screen.getByRole('listitem').getAttribute('data-orphaned')).toBe('true')
      await user.click(screen.getByRole('button', { name: /^Delete/ }))
      expect(store.getState().document.runs).toEqual([])
    })
  })

  // L4: N/A — a row is read from the document the click clears, so its index cannot miss.

  // The dev, 2026-12-07: the pencil edits the override's style in a dialog with {Line}'s fields.
  describe('the edit dialog', () => {
    it('opens on the pencil, dresses the pair with the weight chosen, and shows the one in force', async () => {
      const { store, user } = mount(dressThree)
      // Two stretches, then the pair: the pair is the third.
      await user.click(screen.getByRole('button', { name: 'Edit Override 3' }))
      const dialog = within(screen.getByRole('dialog', { name: 'Override 3' }))
      expect(shown('Style', dialog)).toContain('Dashed')
      await choose(user, 'Weight', 'Heavy', dialog)
      expect(store.getState().document.pairs[0]).toMatchObject({ hand: 'dashed', weight: 1.5 })
      expect(shown('Weight', dialog)).toContain('Heavy')
    })

    it('keeps editing a stretch whose place in the list a dressing moved', async () => {
      const { store, user } = mount(dressThree)
      await user.click(screen.getByRole('button', { name: 'Edit Override 1' }))
      const dialog = within(screen.getByRole('dialog'))
      await choose(user, 'Weight', 'Heavy', dialog)
      await choose(user, 'Style', 'Solid', dialog)
      const run = store.getState().document.runs.find((each) => each.run.includes(0))
      expect(run).toMatchObject({ hand: 'solid', weight: 1.5 })
    })
  })

  // The dev, 2026-12-07: a row's style copied, then laid on another in one undoable step.
  describe('copy and paste', () => {
    it('lays the first stretch’s style on the pair, as one step', async () => {
      const { store, user } = mount(dressThree)
      await user.click(screen.getByRole('button', { name: 'Copy the style of Override 1' }))
      await user.click(screen.getByRole('button', { name: 'Paste the style on Override 3' }))
      expect(store.getState().document.pairs[0]).toMatchObject({ hand: 'dotted' })
      expect(store.getState().rows.at(-1)).toMatchObject({
        kind: 'dress-pair',
        label: 'style pasted Override 3',
      })
    })
  })

  describe('edge cases', () => {
    it('says nothing is overridden on a document with no override', () => {
      mount()
      expect(screen.getByText(/Nothing overridden/)).toBeDefined()
    })

    it('says nothing is overridden once the last override is cleared', async () => {
      const { user } = mount((document) => {
        document.runs.push({ run: [1, 2], hand: 'dotted', source: null, note: null })
      })
      await user.click(screen.getByRole('button', { name: /^Delete/ }))
      expect(screen.getByText(/Nothing overridden/)).toBeDefined()
    })
  })
})
