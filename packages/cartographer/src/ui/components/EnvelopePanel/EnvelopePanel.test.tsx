import { act, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { placeReferenceImage } from '@europe-historical-atlas/core/editor/referenceImage'

import { testStore } from '../../../canvas/testGestureContext'
import { renderInEnglish } from '../../testing/renderInEnglish'
import { ImageBakeContext } from '../../utils/imageBakeChannel'

import { EnvelopePanel } from './EnvelopePanel'

/*
 * The binding, over a real store: the curvature previews and records one step, « Merge the transformation » hands the image
 * to the bake and is greyed once nothing is left to merge, « Reset » is greyed while there is nothing to reset.
 */

const OPEN = { kind: 'add-image', label: 'open' }
const ARC = { style: 'arc', axis: 'horizontal', bend: 40 } as const

/**
 * The panel over a store holding one image, selected, the images being edited.
 * @param bent - whether the image carries an arc
 * @returns the store, the bake command and a user
 */
function mount(bent: boolean) {
  const store = testStore()
  const plate = placeReferenceImage('a', 'plate-a.png', { width: 10, height: 10 }, [0, 0], 1)
  store.getState().addImage(bent ? { ...plate, warp: ARC } : plate, OPEN)
  act(() => {
    store.getState().setImageMode(true)
    store.getState().selectImage('a')
  })
  const bake = vi.fn()
  renderInEnglish(
    <ImageBakeContext value={bake}>
      <EnvelopePanel store={store} />
    </ImageBakeContext>
  )
  return { store, bake, user: userEvent.setup() }
}

describe('EnvelopePanel', () => {
  describe('happy path', () => {
    it('hands the image to the bake on « Merge the transformation »', async () => {
      const { bake, user } = mount(true)
      await user.click(screen.getByRole('button', { name: 'Merge the transformation' }))
      expect(bake).toHaveBeenCalledWith('a')
    })

    it('bends on a curvature settled, as one step the history names', async () => {
      const { store, user } = mount(true)
      const rows = store.getState().rows.length
      await user.click(screen.getByRole('spinbutton', { name: 'Curvature' }))
      await user.keyboard('{ArrowUp}{Enter}')
      expect(store.getState().images[0]?.warp).toMatchObject({ style: 'arc', bend: 41 })
      expect(store.getState().rows).toHaveLength(rows + 1)
      expect(store.getState().undoLabel).toBe('bend the image plate-a.png')
    })

    it('takes the envelope off on « Reset », as one step', async () => {
      const { store, user } = mount(true)
      await user.click(screen.getByRole('button', { name: 'Reset' }))
      expect(store.getState().images[0]?.warp).toBeUndefined()
      expect(store.getState().undoLabel).toBe('reset the envelope of plate-a.png')
    })
  })

  describe('edge cases', () => {
    it('greys both buttons, and offers no curvature, for an image with no envelope', () => {
      mount(false)
      expect(
        screen.getByRole<HTMLButtonElement>('button', { name: 'Merge the transformation' }).disabled
      ).toBe(true)
      expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Reset' }).disabled).toBe(true)
      expect(screen.queryByRole('slider', { name: 'Curvature' })).toBeNull()
    })

    it('says to select an image when none is', () => {
      const store = testStore()
      renderInEnglish(
        <ImageBakeContext value={vi.fn()}>
          <EnvelopePanel store={store} />
        </ImageBakeContext>
      )
      expect(screen.getByText('Select an image (Images Mode).')).toBeTruthy()
    })
  })
})
