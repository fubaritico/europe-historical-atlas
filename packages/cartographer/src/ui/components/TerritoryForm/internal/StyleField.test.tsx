import { fireEvent, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { renderInEnglish } from '../../../testing/renderInEnglish'

import { StyleField } from './StyleField'

describe('StyleField', () => {
  describe('happy path', () => {
    it('says the style the rank gives, and reports the one chosen as it is stored', () => {
      const onSelect = vi.fn()
      renderInEnglish(<StyleField rank="khanate" style={null} onSelect={onSelect} />)

      const list = screen.getByRole('button', { name: 'Style on the map' })
      expect(list.textContent).toContain('automatic: full colour')
      fireEvent.click(list)
      fireEvent.click(screen.getByRole('option', { name: 'tribe 4' }))

      expect(onSelect).toHaveBeenCalledWith('wide')
    })
  })

  describe('variants', () => {
    it('gives the drawing back to the rank', () => {
      const onSelect = vi.fn()
      renderInEnglish(<StyleField rank="tribe_4" style="filled" onSelect={onSelect} />)

      fireEvent.click(screen.getByRole('button', { name: 'Style on the map' }))
      fireEvent.click(screen.getByRole('option', { name: 'automatic: tribe 4' }))

      expect(onSelect).toHaveBeenCalledWith(null)
    })
  })

  // L3 to L5: N/A here — a list of stored values; the draft and the dialogue have their own suites.
})
