import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { renderInEnglish } from '../../testing/renderInEnglish'

import { NumberField } from './NumberField'

/*
 * The field as Illustrator's: an arrow adds one, ‹shift› + an arrow ten; each number shows at once (`onLive`), the step is
 * recorded once, at ‹enter› (`onSettle`).
 */

/**
 * Mount a field holding 100, between 0 and 200.
 * @returns the callbacks and a user
 */
function mount() {
  const onLive = vi.fn()
  const onSettle = vi.fn(() => true)
  renderInEnglish(
    <NumberField
      value={100}
      min={0}
      max={200}
      label="Width"
      unit="px"
      onLive={onLive}
      onSettle={onSettle}
    />
  )
  return { onLive, onSettle, user: userEvent.setup() }
}

describe('NumberField', () => {
  describe('happy path', () => {
    it('shows its value and its unit', () => {
      mount()
      expect(screen.getByRole<HTMLInputElement>('spinbutton', { name: 'Width' }).value).toBe('100')
      expect(screen.getByText('px')).toBeTruthy()
    })

    it('adds one on an arrow and ten with shift, showing each at once and recording nothing yet', async () => {
      const { onLive, onSettle, user } = mount()
      await user.click(screen.getByRole('spinbutton', { name: 'Width' }))
      await user.keyboard('{ArrowUp}')
      expect(onLive).toHaveBeenLastCalledWith(101)
      await user.keyboard('{Shift>}{ArrowUp}{/Shift}')
      expect(onLive).toHaveBeenLastCalledWith(111)
      await user.keyboard('{ArrowDown}')
      expect(onLive).toHaveBeenLastCalledWith(110)
      expect(onSettle).not.toHaveBeenCalled()
    })

    it('records once at ‹enter›, with the number reached', async () => {
      const { onSettle, user } = mount()
      await user.click(screen.getByRole('spinbutton', { name: 'Width' }))
      await user.keyboard('{ArrowUp}{ArrowUp}{Enter}')
      expect(onSettle).toHaveBeenCalledOnce()
      expect(onSettle).toHaveBeenCalledWith(102)
    })
  })

  describe('edge cases', () => {
    it('stops at the bounds, and says a typed number brought back into range', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      const { onSettle, user } = mount()
      const field = screen.getByRole('spinbutton', { name: 'Width' })
      await user.clear(field)
      await user.type(field, '500{Enter}')
      expect(onSettle).toHaveBeenCalledWith(200)
      expect(warn).toHaveBeenCalled()
    })

    it('takes the field back on Escape, recording nothing', async () => {
      const { onLive, onSettle, user } = mount()
      await user.click(screen.getByRole('spinbutton', { name: 'Width' }))
      await user.keyboard('{ArrowUp}{Escape}')
      expect(onLive).toHaveBeenLastCalledWith(100)
      expect(onSettle).not.toHaveBeenCalled()
    })

    it('records nothing for a number left as it was', async () => {
      const { onSettle, user } = mount()
      await user.click(screen.getByRole('spinbutton', { name: 'Width' }))
      await user.keyboard('{ArrowUp}{ArrowDown}{Enter}')
      expect(onSettle).not.toHaveBeenCalled()
    })
  })

  describe('a value shown rounded', () => {
    it('records nothing for the number shown retyped, and puts the exact value back', async () => {
      const onLive = vi.fn()
      const onSettle = vi.fn(() => true)
      renderInEnglish(
        <NumberField
          value={123.456}
          min={0}
          max={200}
          label="Width"
          onLive={onLive}
          onSettle={onSettle}
        />
      )
      const user = userEvent.setup()
      const field = screen.getByRole<HTMLInputElement>('spinbutton', { name: 'Width' })
      expect(field.value).toBe('123')
      await user.click(field)
      await user.keyboard('{ArrowUp}{ArrowDown}{Enter}')
      expect(onSettle).not.toHaveBeenCalled()
      expect(onLive).toHaveBeenLastCalledWith(123.456)
    })
  })

  describe('a value refused when it settles', () => {
    it('puts back the value the typing started from, so no keystroke stays shown outside the history', async () => {
      const onLive = vi.fn()
      const onSettle = vi.fn(() => false)
      renderInEnglish(
        <NumberField
          value={0}
          min={-100}
          max={100}
          label="Stretch"
          onLive={onLive}
          onSettle={onSettle}
        />
      )
      const user = userEvent.setup()
      const field = screen.getByRole('spinbutton', { name: 'Stretch' })
      await user.click(field)
      await user.keyboard('{ArrowUp}{Enter}')
      expect(onSettle).toHaveBeenCalledWith(1)
      expect(onLive).toHaveBeenLastCalledWith(0)
    })
  })
})
