import { act, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { sharedBorderDocument } from '@europe-historical-atlas/core/editor/documentFixtures'

import { testStore } from '../../../canvas/testGestureContext'
import { renderInEnglish } from '../../testing/renderInEnglish'

import { LinePanel } from './LinePanel'

/*
 * The binding, not the view: `internal/LineView.test.tsx` proves the buttons report with spies; here a real
 * store proves the scope picks the action — a stretch is a run override, the whole border a pair override
 * (QUAL-005).
 *
 * France holds the ring 0 1 2 3, the Empire 1 4 5 2: the segment 1–2 is their shared limit, 0–1 is against
 * nobody.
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

/** How the fixture's two polities are named on a step's label. */
const BETWEEN = 'Reaume de France – Sacrum Imperium'

/**
 * Mount the panel over a real store on the shared-border document, France aimed at.
 * @param selected - the anchors the white arrow has selected
 * @returns the store and a user
 */
function mount(selected: readonly number[]) {
  const store = testStore(sharedBorderDocument())
  store.getState().chooseTarget('fr-couronne')
  store.getState().setSelectedAnchors(selected)
  renderInEnglish(<LinePanel store={store} />)
  return { store, user: userEvent.setup() }
}

/**
 * The run overrides of the store's document, each as its sorted anchors and its hand.
 * @param store - the store
 * @returns the runs
 */
function runsOf(store: ReturnType<typeof mount>['store']) {
  return store.getState().document.runs.map((override) => ({
    run: [...override.run].sort((a, b) => a - b),
    hand: override.hand,
  }))
}

/**
 * The history's last step.
 * @param store - the store
 * @returns its kind and label
 */
function lastStep(store: ReturnType<typeof mount>['store']) {
  const row = store.getState().rows.at(-1)
  return { kind: row?.kind, label: row?.label }
}

describe('LinePanel', () => {
  describe('happy path', () => {
    it('dresses the selected stretch with a run override on [Dotted], recorded as dress-run', async () => {
      const { store, user } = mount([1, 2])
      await choose(user, 'Style', 'Dotted')
      expect(runsOf(store)).toEqual([{ run: [1, 2], hand: 'dotted' }])
      expect(store.getState().document.pairs).toEqual([])
      expect(lastStep(store)).toEqual({ kind: 'dress-run', label: `dotted ${BETWEEN}` })
    })
  })

  describe('the weight (CARTO-665)', () => {
    it('weighs the stretch and keeps its pattern, as one undoable step', async () => {
      const { store, user } = mount([1, 2])
      await choose(user, 'Style', 'Dotted')
      await choose(user, 'Weight', 'Heavy')
      expect(store.getState().document.runs.map((run) => [run.hand, run.weight])).toEqual([
        ['dotted', 1.5],
      ])
      expect(lastStep(store)).toEqual({ kind: 'dress-run', label: `heavy ${BETWEEN}` })
      expect(shown('Weight')).toContain('Heavy')
    })

    it('weighs the whole border under [Whole border]', async () => {
      const { store, user } = mount([1, 2])
      await user.click(screen.getByRole('radio', { name: 'Whole border' }))
      await choose(user, 'Weight', 'Thin')
      expect(store.getState().document.pairs.map((pair) => [pair.hand, pair.weight])).toEqual([
        [null, 0.5],
      ])
    })
  })

  // Review QUAL-001 of 2026-12-08: the opacity and the reach reach the document, not only a spy.
  describe('the opacity and the reach', () => {
    it('lays a typed opacity and « close up only » on the stretch, each one undoable step', async () => {
      const { store, user } = mount([1, 2])
      await user.type(screen.getByRole('spinbutton', { name: 'Opacity, in percent' }), '60{Enter}')
      await choose(user, 'Visible', 'Close up (level 2 on)')
      expect(store.getState().document.runs).toEqual([
        expect.objectContaining({ run: [1, 2], opacity: 0.6, closeUpOnly: true }),
      ])
      expect(lastStep(store)).toEqual({ kind: 'dress-run', label: `close up only ${BETWEEN}` })
    })
  })

  describe('variants', () => {
    it('dresses the whole border with a pair override under [Whole border], recorded as dress-pair', async () => {
      const { store, user } = mount([1, 2])
      await user.click(screen.getByRole('radio', { name: 'Whole border' }))
      await choose(user, 'Style', 'Dashed')
      expect(store.getState().document.pairs.map((pair) => [pair.between, pair.hand])).toEqual([
        [['fr-couronne', 'hre'], 'dashed'],
      ])
      expect(store.getState().document.runs).toEqual([])
      expect(lastStep(store)).toEqual({ kind: 'dress-pair', label: `dashed ${BETWEEN}` })
    })

    it('reads the pair’s hand as chosen once the whole border is dressed', async () => {
      const { user } = mount([1, 2])
      await user.click(screen.getByRole('radio', { name: 'Whole border' }))
      await choose(user, 'Style', 'Double')
      expect(shown('Style')).toContain('Double')
    })

    it('gives a dressed stretch back to the rule on [Auto]', async () => {
      const { store, user } = mount([1, 2])
      await choose(user, 'Style', 'Dotted')
      await choose(user, 'Style', 'Auto')
      expect(store.getState().document.runs).toEqual([])
      expect(lastStep(store)).toEqual({ kind: 'dress-run', label: `auto ${BETWEEN}` })
    })
  })

  describe('managed errors', () => {
    it('does not offer the whole border for a stretch against nobody, and dresses the stretch', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      const { store, user } = mount([0, 1])
      const border = screen.getByRole('radio', { name: 'Whole border' })
      expect(border.getAttribute('aria-disabled')).toBe('true')
      await user.click(border)
      expect(warn).toHaveBeenCalledOnce()
      await choose(user, 'Style', 'Solid')
      expect(runsOf(store)).toEqual([{ run: [0, 1], hand: 'solid' }])
      expect(store.getState().document.pairs).toEqual([])
      warn.mockRestore()
    })

    it('shows the hint and no pattern with nobody aimed at', () => {
      const { store } = mount([1, 2])
      act(() => {
        store.getState().chooseTarget(null)
      })
      expect(screen.getByText(/Select a stretch of the aimed polity/)).toBeDefined()
      expect(screen.queryByRole('button', { name: 'Style' })).toBeNull()
    })
  })

  // L4: N/A — a pattern is offered only over at least one segment, which the slice always dresses.

  describe('edge cases', () => {
    it('dresses the stretch when the whole border was chosen and the selection then lost its neighbour', async () => {
      const { store, user } = mount([1, 2])
      await user.click(screen.getByRole('radio', { name: 'Whole border' }))
      act(() => {
        store.getState().setSelectedAnchors([0, 1])
      })
      expect(screen.getByRole('radio', { name: 'This stretch' }).getAttribute('aria-checked')).toBe(
        'true'
      )
      await choose(user, 'Style', 'Dotted')
      expect(runsOf(store)).toEqual([{ run: [0, 1], hand: 'dotted' }])
      expect(store.getState().document.pairs).toEqual([])
    })

    // The dev, 2026-12-07: a click on a border selects an edge (CARTO-397), and that edge must be dressable.
    it('dresses the edge a click selected, with no anchor selected', async () => {
      const { store, user } = mount([])
      act(() => {
        store.getState().setSelectedEdge([1, 2])
      })
      await choose(user, 'Style', 'Dotted')
      expect(runsOf(store)).toEqual([{ run: [1, 2], hand: 'dotted' }])
    })

    it('reads a selection published after mounting', () => {
      const { store } = mount([])
      expect(screen.queryByRole('button', { name: 'Style' })).toBeNull()
      act(() => {
        store.getState().setSelectedAnchors([1, 2])
      })
      expect(screen.getByText(`1 segment · ${BETWEEN}`)).toBeDefined()
    })
  })
})
