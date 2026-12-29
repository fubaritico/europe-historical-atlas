import { fireEvent, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { TRIBUTARY_STATUS } from '@europe-historical-atlas/core/data/tributary'

import { renderInEnglish } from '../../../testing/renderInEnglish'

import { StandingFields } from './StandingFields'

describe('StandingFields', () => {
  describe('happy path', () => {
    // The dev, 2026-12-29: the map draws a tributary its own way, so the form must be able to say it.
    it('offers the tributary by its name and reports it as it is stored', () => {
      const onField = vi.fn()
      renderInEnglish(
        <StandingFields ranks={['tribe']} rank="tribe" status={null} onField={onField} />
      )

      fireEvent.click(screen.getByRole('button', { name: 'Status' }))
      fireEvent.click(screen.getByRole('option', { name: 'tributary' }))

      expect(onField).toHaveBeenCalledWith('status', TRIBUTARY_STATUS)
    })
  })

  // L2 to L5: N/A here — a list of stored values; the draft and the dialog have their own suites.
})
