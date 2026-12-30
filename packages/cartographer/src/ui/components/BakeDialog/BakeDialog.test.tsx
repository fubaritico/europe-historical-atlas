import { act, fireEvent, render, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { createLocaleStore } from '../../../i18n/localeStore'
import { createBakeWindow } from '../../../persistence/bakeWindow'
import { renderInEnglish } from '../../testing/renderInEnglish'
import { LocaleProvider } from '../LocaleProvider'

import { BakeDialog } from './BakeDialog'

// CARTO-648, the dev, 2026-12-05: a window over a veil says the step under way, « Annuler » stops it.

/**
 * Mount the dialogue over a fresh board, a generation opened.
 * @param stop - what « Annuler » stops
 * @returns the board and a user
 */
function mounted(stop = vi.fn()) {
  const generation = createBakeWindow()
  render(
    <LocaleProvider store={createLocaleStore('fr')}>
      <BakeDialog generation={generation} />
    </LocaleProvider>
  )
  act(() => {
    generation.open('1200', stop)
  })
  return { generation, stop, user: userEvent.setup() }
}

/** The open dialogue's contents. */
function open() {
  const node = document.querySelector<HTMLElement>('dialog[open]')
  if (node === null) throw new Error('no open dialogue')
  return within(node)
}

describe('BakeDialog', () => {
  describe('happy path', () => {
    it('opens on the year, lists every step and marks the one under way', () => {
      const { generation } = mounted()
      expect(open().getByText('Génération de la texture de 1200')).toBeTruthy()
      expect(open().getByText('Démarrage du calcul…')).toBeTruthy()
      act(() => {
        generation.step('ready')
      })
      // The one line read aloud as it moves (review A11Y-001).
      expect(open().getByText('Étape 3 sur 4 : L’année calculée et ses tribus')).toBeTruthy()
      const current = document.querySelector('[aria-current="step"]')
      expect(current?.textContent).toBe('L’année calculée et ses tribus')
      expect(document.querySelectorAll('.bake-dialog__step--done').length).toBe(2)
      expect(document.querySelectorAll('.bake-dialog__step').length).toBe(4)
    })

    it('closes by itself once the generation is done', () => {
      const { generation } = mounted()
      act(() => {
        generation.close()
      })
      expect(document.querySelector('dialog[open]')).toBeNull()
    })
  })

  describe('variants', () => {
    it('« Annuler » stops the generation and closes the window', async () => {
      const { stop, user } = mounted()
      await user.click(open().getByRole('button', { name: 'Annuler' }))
      expect(stop).toHaveBeenCalledTimes(1)
      expect(document.querySelector('dialog[open]')).toBeNull()
    })

    it('speaks English in an English page', () => {
      const generation = createBakeWindow()
      renderInEnglish(<BakeDialog generation={generation} />)
      act(() => {
        generation.open('1100', () => undefined)
      })
      expect(open().getByText('Generating the texture of 1100')).toBeTruthy()
    })
  })

  describe('managed errors', () => {
    it('says the step that failed and the computation’s words, as an alert', () => {
      const { generation } = mounted()
      act(() => {
        generation.step('images')
        generation.fail('Error: a distance is broken')
      })
      const alert = open().getByRole('alert')
      expect(alert.textContent).toContain('l’étape « Les territoires en images, par tuile »')
      expect(alert.textContent).toContain('Error: a distance is broken')
    })

    it('says a failure before any step', () => {
      const { generation } = mounted()
      act(() => {
        generation.fail('the dev server could not run the generation')
      })
      expect(open().getByRole('alert').textContent).toContain('La génération n’a pas pu démarrer.')
    })

    // Review A11Y-001: the step line held the focus and goes with the failure.
    it('puts the focus on the failure, never on « Fermer »', () => {
      const { generation } = mounted()
      act(() => {
        generation.step('overlaps')
        generation.fail('broken')
      })
      expect(document.activeElement).toBe(open().getByRole('alert'))
    })
  })

  describe('edge cases', () => {
    // Review A11Y-003: on « Annuler », a stray ‹enter› would stop the computation.
    it('opens with the focus on the step line, never on « Annuler »', () => {
      mounted()
      expect(document.activeElement?.textContent).toBe('Démarrage du calcul…')
    })

    // Review A11Y-002: after a failure nothing runs; the button closes.
    it('names its button « Fermer » after a failure, which closes the window', async () => {
      const { generation, stop, user } = mounted()
      act(() => {
        generation.fail('broken')
      })
      await user.click(open().getByRole('button', { name: 'Fermer' }))
      expect([stop.mock.calls.length, document.querySelector('dialog[open]')]).toEqual([0, null])
    })

    // Mutation: an `onClose` that closes would let a key pressed by mistake stop forty seconds of computation.
    it('stays open, and stops nothing, on ‹escape› and on the backdrop', () => {
      const { stop } = mounted()
      const node = document.querySelector('dialog')
      if (node === null) throw new Error('no dialogue')
      fireEvent(node, new Event('cancel', { cancelable: true }))
      fireEvent.click(node)
      expect([stop.mock.calls.length, node.hasAttribute('open')]).toEqual([0, true])
    })

    it('opens again when the browser closed it while the generation runs', () => {
      const { stop } = mounted()
      const node = document.querySelector('dialog')
      if (node === null) throw new Error('no dialogue')
      act(() => {
        node.close()
      })
      expect(document.querySelector('dialog[open]')).not.toBeNull()
      expect(stop).not.toHaveBeenCalled()
    })
  })
})
