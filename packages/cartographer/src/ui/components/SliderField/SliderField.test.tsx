import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { renderInEnglish } from '../../testing/renderInEnglish'

import { SliderField } from './SliderField'

/*
 * A row of the transformation panels: the slider and its number show at once and record once — and a value the store
 * refuses records nothing.
 */

/**
 * Mount a row holding 0, between −100 and 100.
 * @param accepted - what the store answers to each value
 * @returns the callbacks and a user
 */
function mount(accepted: boolean) {
  const onLive = vi.fn(() => accepted)
  const onSettle = vi.fn()
  renderInEnglish(
    <SliderField
      label="Stretch"
      value={0}
      min={-100}
      max={100}
      unit="%"
      onLive={onLive}
      onSettle={onSettle}
    />
  )
  return { onLive, onSettle, user: userEvent.setup() }
}

describe('SliderField', () => {
  describe('happy path', () => {
    it('shows a typed number at once and records it once', async () => {
      const { onLive, onSettle, user } = mount(true)
      await user.click(screen.getByRole('spinbutton', { name: 'Stretch' }))
      await user.keyboard('{ArrowUp}{Enter}')
      expect(onLive).toHaveBeenLastCalledWith(1)
      expect(onSettle).toHaveBeenCalledOnce()
    })
  })

  describe('managed errors', () => {
    it('records nothing for a number the store refuses', async () => {
      const { onLive, onSettle, user } = mount(false)
      await user.click(screen.getByRole('spinbutton', { name: 'Stretch' }))
      await user.keyboard('{ArrowUp}{Enter}')
      expect(onLive).toHaveBeenCalled()
      expect(onSettle).not.toHaveBeenCalled()
    })
  })

  describe('variants', () => {
    it('is out of use when disabled', () => {
      renderInEnglish(
        <SliderField
          label="Stretch"
          value={0}
          min={-100}
          max={100}
          onLive={() => true}
          onSettle={vi.fn()}
          disabled
        />
      )
      expect(screen.getByRole<HTMLInputElement>('spinbutton', { name: 'Stretch' }).disabled).toBe(
        true
      )
    })
  })
})
