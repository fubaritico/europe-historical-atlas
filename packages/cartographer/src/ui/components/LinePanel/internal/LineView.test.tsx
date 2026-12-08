import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { renderInEnglish } from '../../../testing/renderInEnglish'

import { LineView } from './LineView'

import type { LineViewProps } from './LineView'

afterEach(() => {
  vi.restoreAllMocks()
})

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
 * Render the view with spies, overriding what a test needs.
 * @param overrides - the props that differ
 * @returns the props rendered and a user
 */
function mount(overrides: Partial<LineViewProps> = {}) {
  const props: LineViewProps = {
    segments: 11,
    between: 'Royaume de France – Royaume de Bourgogne',
    canDressBorder: true,
    hand: null,
    mixed: false,
    scope: 'stretch',
    onScope: vi.fn(),
    onHand: vi.fn(),
    color: null,
    weight: null,
    opacity: null,
    closeUpOnly: null,
    onColor: vi.fn(),
    onWeight: vi.fn(),
    onOpacity: vi.fn(),
    onCloseUpOnly: vi.fn(),
    copied: null,
    onCopy: vi.fn(),
    onStyle: vi.fn(),
    ...overrides,
  }
  renderInEnglish(<LineView {...props} />)
  return { ...props, user: userEvent.setup() }
}

describe('LineView', () => {
  describe('the weight (CARTO-665)', () => {
    it('dresses the stretch with the weight chosen, and shows the one in force', async () => {
      const { onWeight, user } = mount({ weight: 1.5 })
      expect(shown('Weight')).toContain('Heavy')
      await choose(user, 'Weight', 'Thin')
      expect(onWeight).toHaveBeenCalledWith(0.5)
      await choose(user, 'Weight', 'Auto')
      expect(onWeight).toHaveBeenLastCalledWith(null)
    })

    it('offers the ink beside the pattern and the weight', () => {
      mount({ color: '#aa2200' })
      expect(screen.getByText('Colour')).toBeDefined()
      expect(screen.getByRole('button', { name: 'Weight' })).toBeDefined()
    })
  })

  describe('happy path', () => {
    it('says what is selected, and dresses it with the pattern chosen', async () => {
      const { onHand, user } = mount()
      expect(
        screen.getByText('11 segments · Royaume de France – Royaume de Bourgogne')
      ).toBeDefined()
      await choose(user, 'Style', 'Dotted')
      expect(onHand).toHaveBeenCalledWith('dotted')
    })
  })

  describe('variants', () => {
    it('gives the stretch back to the rule with Auto', async () => {
      const { onHand, user } = mount({ hand: 'dotted' })
      await choose(user, 'Style', 'Auto')
      expect(onHand).toHaveBeenCalledWith(null)
    })

    it('marks the hand in force', () => {
      mount({ hand: 'dashed' })
      expect(shown('Style')).toContain('Dashed')
    })

    it('marks Auto when no hand is in force', () => {
      mount({ hand: null })
      expect(shown('Style')).toContain('Auto')
    })

    it('switches to the whole border', async () => {
      const { onScope, user } = mount()
      await user.click(screen.getByRole('radio', { name: 'Whole border' }))
      expect(onScope).toHaveBeenCalledWith('border')
    })
  })

  describe('managed errors', () => {
    it('refuses the whole border when the stretch runs against several neighbours, and says so', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      const { onScope, user } = mount({ canDressBorder: false })
      const whole = screen.getByRole('radio', { name: 'Whole border' })
      expect(whole.getAttribute('aria-disabled')).toBe('true')
      await user.click(whole)
      expect(onScope).not.toHaveBeenCalled()
      expect(warn).toHaveBeenCalledOnce()
    })
  })

  // L4: N/A — a view; the edits' refusals are the slice's (borderOverrides.test.ts).

  describe('edge cases', () => {
    it('shows the hint, and no pattern, when nothing is selected', () => {
      mount({ segments: 0 })
      expect(screen.getByText(/Select a stretch/)).toBeDefined()
      expect(screen.queryByRole('button', { name: 'Style' })).toBeNull()
    })

    it('marks no pattern when the stretch carries different hands', () => {
      mount({ hand: null, mixed: true })
      // No option reads as chosen — neither the rule's nor any pattern.
      expect(shown('Style')).not.toMatch(/Auto|Solid|Dotted|Dashed|Double|Hidden/)
    })
  })
})
