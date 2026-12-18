import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { Frame } from './Frame'
import { FRAME_LATERALS } from './frameProps'
import { FRAME_VARIANTS_PIECES } from './utils/frameVariants'

import type { FramePieces } from './frameProps'

/**
 * The framed window, found by its name.
 * @param name - the band's text
 * @returns the window
 */
function windowNamed(name: string): HTMLElement {
  return screen.getByRole('region', { name })
}

describe('Frame', () => {
  describe('happy path', () => {
    it('names the window by its band and shows its content', () => {
      render(
        <Frame variant="sceau" title="Bataille · 1100">
          <p>Bohémond est fait prisonnier.</p>
        </Frame>
      )
      expect(windowNamed('Bataille · 1100')).toBeTruthy()
      expect(screen.getByText('Bohémond est fait prisonnier.')).toBeTruthy()
    })

    it('calls the action when its button is pressed', async () => {
      const onAction = vi.fn()
      render(<Frame variant="sceau" title="Aide" action={{ label: 'Fermer', onAction }} />)
      await userEvent.click(screen.getByRole('button', { name: 'Fermer' }))
      expect(onAction).toHaveBeenCalledTimes(1)
    })
  })

  describe('variants', () => {
    it('dresses « Sceau » with its corner, its Λ and its button astride the bottom edge', () => {
      const { container } = render(
        <Frame variant="sceau" title="Aide" action={{ label: 'Fermer', onAction: vi.fn() }} />
      )
      const frame = windowNamed('Aide')
      expect(frame.className.split(' ')).toEqual(
        expect.arrayContaining(['fr', 'v-sceau', 'k-encoches', 't-lambda'])
      )
      expect(container.querySelector('.atlas-logo')?.textContent).toBe('Λ')
      const button = screen.getByRole('button', { name: 'Fermer' })
      expect(button.closest('.fr-mark-piece.bottom')).not.toBeNull()
      expect(button.closest('.ui-card__footer')).toBeNull()
    })

    it('dresses « Palmette » with its corner and its palmette, its button in the footer, no Λ', () => {
      const { container } = render(
        <Frame variant="palmette" title="Aide" action={{ label: 'Annuler', onAction: vi.fn() }} />
      )
      expect(windowNamed('Aide').className.split(' ')).toEqual(
        expect.arrayContaining(['v-palmette', 'k-emboite', 't-palmette'])
      )
      expect(container.querySelector('.atlas-logo')).toBeNull()
      const button = screen.getByRole('button', { name: 'Annuler' })
      expect(button.closest('.ui-card__footer')).not.toBeNull()
      expect(button.closest('.fr-mark-piece')).toBeNull()
    })

    it('dresses « Entrelacs » with its corner alone: nothing on its edges, no button even when one is handed', () => {
      const { container } = render(
        <Frame variant="entrelacs" title="Aide" action={{ label: 'Fermer', onAction: vi.fn() }} />
      )
      expect(windowNamed('Aide').className.split(' ')).toEqual(
        expect.arrayContaining(['v-entrelacs', 'k-carres-double', 't-0'])
      )
      expect(container.querySelector('.atlas-logo')).toBeNull()
      expect(container.querySelector('.fr-mark-piece')).toBeNull()
      expect(screen.queryByRole('button', { name: 'Fermer' })).toBeNull()
    })

    // « Carrés aux angles » (ATLAS-759, the frieze's box): its corner « carrés aux angles », nothing on its edges, no
    // button even when one is handed.
    it('dresses « Carrés aux angles » with its corner alone: nothing on its edges, no button', () => {
      const { container } = render(
        <Frame
          variant="carres-aux-angles"
          title="Frise"
          action={{ label: 'Fermer', onAction: vi.fn() }}
        />
      )
      expect(windowNamed('Frise').className.split(' ')).toEqual(
        expect.arrayContaining(['v-carres-aux-angles', 'k-carres-angle', 't-0'])
      )
      expect(container.querySelector('.fr-mark-piece')).toBeNull()
      expect(screen.queryByRole('button', { name: 'Fermer' })).toBeNull()
    })

    it('replaces the variant’s pieces by the ones handed, and drops the variant’s own class', () => {
      const pieces: FramePieces = {
        ...FRAME_VARIANTS_PIECES.sceau,
        corner: 'droit',
        lambdaTone: 'clair',
        lambdaRing: true,
        lambdaLarge: true,
        buttonTone: 'clair',
        lateral: 'losange-filet',
      }
      const { container } = render(
        <Frame
          variant="palmette"
          title="Aide"
          pieces={pieces}
          action={{ label: 'Fermer', onAction: vi.fn() }}
        />
      )
      const classes = windowNamed('Aide').className.split(' ')
      expect(classes).toEqual(expect.arrayContaining(['k-droit', 't-lambda']))
      expect(classes).not.toContain('v-palmette')
      expect(container.querySelector('.atlas-logo')?.className).toContain('clair anneau grand')
      expect(container.querySelectorAll('.fr-lateral.losange-filet')).toHaveLength(2)
      expect(screen.getByRole('button', { name: 'Fermer' }).className).toContain('fr-button clair')
    })

    it.each(['sceau', 'palmette'] as const)(
      'sets the Λ on the top edge of « %s » when the logo is asked, in place of its ornament',
      (variant) => {
        const { container } = render(<Frame variant={variant} title="Aide" displayLogo />)
        const classes = windowNamed('Aide').className.split(' ')
        expect(classes).toContain('t-lambda')
        expect(classes).not.toContain('t-palmette')
        expect(container.querySelector('.atlas-logo')).not.toBeNull()
      }
    )

    it('turns the Λ of the top edge when asked, and only then', () => {
      const { container } = render(<Frame variant="sceau" title="Aide" animateLogo />)
      expect(container.querySelector('.atlas-logo')?.className.split(' ')).toContain('anime')
      const still = render(<Frame variant="sceau" title="Note" />)
      expect(still.container.querySelector('.atlas-logo')?.className.split(' ')).not.toContain(
        'anime'
      )
    })

    it('draws no band and no named window without a title, its content still shown', () => {
      const { container } = render(
        <Frame variant="palmette">
          <p>Les siècles</p>
        </Frame>
      )
      expect(container.querySelector('.fr-band')).toBeNull()
      expect(screen.queryByRole('region')).toBeNull()
      expect(container.querySelector('section.fr')?.hasAttribute('aria-labelledby')).toBe(false)
      expect(screen.getByText('Les siècles')).toBeTruthy()
    })

    it('keeps the variant’s own ornament without the logo', () => {
      const { container } = render(<Frame variant="palmette" title="Aide" />)
      expect(windowNamed('Aide').className.split(' ')).toContain('t-palmette')
      expect(container.querySelector('.atlas-logo')).toBeNull()
    })

    it('turns to the night frame when asked', () => {
      render(<Frame variant="sceau" title="Aide" night />)
      expect(windowNamed('Aide').className.split(' ')).toContain('nuit')
    })

    it('keeps the caller’s class, for its layout', () => {
      render(<Frame variant="sceau" title="Aide" className="atlas-help" />)
      expect(windowNamed('Aide').className.split(' ')).toContain('atlas-help')
    })
  })

  // L3: N/A — every prop is typed; a missing action is a window without a button (edge cases).
  // L4: N/A — nothing asynchronous, nothing read from outside the props.

  describe('edge cases', () => {
    it.each(['sceau', 'palmette', 'entrelacs', 'carres-aux-angles'] as const)(
      'draws no button at all without an action — %s',
      (variant) => {
        render(<Frame variant={variant} title="Aide" />)
        expect(screen.queryByRole('button')).toBeNull()
      }
    )

    it('draws no button when the pieces say none, even with an action', () => {
      render(
        <Frame
          variant="sceau"
          title="Aide"
          pieces={{ ...FRAME_VARIANTS_PIECES.sceau, bottom: '0' }}
          action={{ label: 'Fermer', onAction: vi.fn() }}
        />
      )
      expect(screen.queryByRole('button')).toBeNull()
    })

    it('hides its twelve pieces of rules from assistive technology', () => {
      const { container } = render(<Frame variant="sceau" title="Aide" />)
      const rules = container.querySelectorAll('.fr-corner, .fr-edge, .fr-mark, .fr-side')
      expect(rules).toHaveLength(12)
      rules.forEach((piece) => {
        expect(piece.getAttribute('aria-hidden')).toBe('true')
      })
    })

    it('gives each window its own name, two frames on one page', () => {
      render(
        <>
          <Frame variant="sceau" title="Aide" />
          <Frame variant="palmette" title="Sources" />
        </>
      )
      expect(windowNamed('Aide')).not.toBe(windowNamed('Sources'))
    })
  })

  // Review QUAL-003 of 2026-11-30: every option reaches its class. That every drawing the sheet names is on disk stays
  // unchecked: Vitest hands a stylesheet over empty, even as `?raw`.
  describe('the pieces and their drawings', () => {
    it.each(FRAME_LATERALS.filter((lateral) => lateral !== 'aucun'))(
      'sets the laterals « %s » on each side of the capsule',
      (lateral) => {
        const { container } = render(
          <Frame
            variant="sceau"
            title="Aide"
            pieces={{ ...FRAME_VARIANTS_PIECES.sceau, lateral }}
            action={{ label: 'Fermer', onAction: vi.fn() }}
          />
        )
        expect(container.querySelectorAll(`.fr-lateral.${lateral}`)).toHaveLength(2)
      }
    )

    it('sets no laterals when the pieces say none', () => {
      const { container } = render(
        <Frame
          variant="sceau"
          title="Aide"
          pieces={{ ...FRAME_VARIANTS_PIECES.sceau, lateral: 'aucun' }}
          action={{ label: 'Fermer', onAction: vi.fn() }}
        />
      )
      expect(container.querySelector('.fr-lateral')).toBeNull()
    })

    it('dresses the medallion and the button in the dark tone of « Sceau »', () => {
      const { container } = render(
        <Frame variant="sceau" title="Aide" action={{ label: 'Fermer', onAction: vi.fn() }} />
      )
      expect(container.querySelector('.atlas-logo')?.className).toContain('sombre')
      expect(screen.getByRole('button', { name: 'Fermer' }).className).toContain('fr-button sombre')
    })
  })
})
