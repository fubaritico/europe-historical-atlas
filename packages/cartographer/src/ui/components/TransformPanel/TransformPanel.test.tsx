import { act, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'

import { placeReferenceImage } from '@europe-historical-atlas/core/editor/referenceImage'

import { testStore } from '../../../canvas/testGestureContext'
import { renderInEnglish } from '../../testing/renderInEnglish'

import { TransformPanel } from './TransformPanel'

/*
 * The binding, over a real store: the fields read the image selected, show each number at once and record one step when it
 * settles (the dev's mockup, 2026-12-11).
 */

const OPEN = { kind: 'add-image', label: 'open' }

/**
 * The panel over a store holding one image, selected, the images being edited.
 * @returns the store and a user
 */
function mount() {
  const store = testStore()
  store
    .getState()
    .addImage(placeReferenceImage('a', 'plate-a.png', { width: 10, height: 10 }, [0, 0], 1), OPEN)
  act(() => {
    store.getState().setImageMode(true)
    store.getState().selectImage('a')
  })
  renderInEnglish(<TransformPanel store={store} />)
  return { store, user: userEvent.setup() }
}

describe('TransformPanel', () => {
  describe('happy path', () => {
    it('offers the width, the height, the rotation, the stretch and its start', () => {
      mount()
      for (const name of ['Width', 'Height', 'Rotation'])
        expect(screen.getByRole('spinbutton', { name })).toBeTruthy()
      expect(screen.getAllByRole('slider').map((each) => each.getAttribute('aria-label'))).toEqual([
        'Stretch',
        'Start',
      ])
    })

    it('resizes on a number settled, as one step the history names', async () => {
      const { store, user } = mount()
      const rows = store.getState().rows.length
      const width = screen.getByRole('spinbutton', { name: 'Width' })
      await user.click(width)
      await user.keyboard('{Shift>}{ArrowUp}{/Shift}{Enter}')
      expect(store.getState().rows).toHaveLength(rows + 1)
      expect(store.getState().undoLabel).toBe('resize the image plate-a.png')
    })

    it('stretches on a number settled, as one step', async () => {
      const { store, user } = mount()
      const stretch = screen.getAllByRole('spinbutton', { name: 'Stretch' })[0]
      if (stretch === undefined) throw new Error('no stretch field')
      await user.click(stretch)
      await user.keyboard('{ArrowUp}{Enter}')
      expect(store.getState().images[0]?.stretch).toBe(1)
      expect(store.getState().undoLabel).toBe('stretch the image plate-a.png')
    })
  })

  describe('edge cases', () => {
    it('says to select an image when none is, with no field', () => {
      const store = testStore()
      renderInEnglish(<TransformPanel store={store} />)
      expect(screen.getByText('Select an image (Images Mode).')).toBeTruthy()
      expect(screen.queryByRole('spinbutton')).toBeNull()
    })
  })
})
