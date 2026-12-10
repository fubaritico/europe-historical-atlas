import { render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { useOpenAnchored } from './useOpenAnchored'

/**
 * A list of two cities, each folded on its proofs, read at an anchor.
 * @param props - the anchor
 * @param props.hash - the address's anchor
 * @returns the list
 */
function Cities({ hash }: Readonly<{ hash: string }>) {
  // Effects
  useOpenAnchored(hash)

  // Render
  return (
    <ul>
      <li id="knin-1">
        <details>
          <summary>Knin</summary>
          <p>regnum Croatiae</p>
        </details>
      </li>
      <li id="évreux-2">
        <details>
          <summary>Évreux</summary>
        </details>
      </li>
      <li id="bare-3">Ys</li>
    </ul>
  )
}

/**
 * Whether a city's line is unfolded.
 * @param name - the city's name
 * @returns `true` when its `details` is open
 */
function isOpen(name: string): boolean {
  return screen.getByText(name).closest('details')?.open === true
}

// jsdom lays nothing out, so it has no `scrollIntoView`: a stand-in records the line brought into view.
const scrolled = vi.fn()

beforeEach(() => {
  Element.prototype.scrollIntoView = scrolled
})

afterEach(() => {
  scrolled.mockReset()
})

describe('useOpenAnchored', () => {
  describe('happy path', () => {
    it('unfolds the city the anchor names and brings it into view, the others left folded', () => {
      render(<Cities hash="#knin-1" />)
      expect([isOpen('Knin'), isOpen('Évreux')]).toEqual([true, false])
      expect(scrolled.mock.contexts).toEqual([document.getElementById('knin-1')])
    })
  })

  describe('variants', () => {
    it('follows the anchor when it changes, the first city left as the reader has it', () => {
      const { rerender } = render(<Cities hash="#knin-1" />)
      rerender(<Cities hash="#évreux-2" />)
      expect([isOpen('Knin'), isOpen('Évreux')]).toEqual([true, true])
      expect(scrolled).toHaveBeenCalledTimes(2)
    })

    it('reads an anchor as the address encodes it', () => {
      render(<Cities hash="#%C3%A9vreux-2" />)
      expect(isOpen('Évreux')).toBe(true)
    })

    it('brings into view a line that has nothing to unfold', () => {
      render(<Cities hash="#bare-3" />)
      expect(scrolled.mock.contexts).toEqual([document.getElementById('bare-3')])
    })
  })

  describe('managed errors', () => {
    it('does nothing for an anchor that names no line of the page', () => {
      render(<Cities hash="#paris-9" />)
      expect([isOpen('Knin'), isOpen('Évreux'), scrolled.mock.calls.length]).toEqual([
        false,
        false,
        0,
      ])
    })
  })

  describe('edge cases', () => {
    it.each(['', '#'])('does nothing for the address « %s », which has no anchor', (hash) => {
      render(<Cities hash={hash} />)
      expect([isOpen('Knin'), scrolled.mock.calls.length]).toEqual([false, 0])
    })
  })

  // L4: N/A — an anchor is a text looked up by id; nothing in it can fail the lookup.
})
