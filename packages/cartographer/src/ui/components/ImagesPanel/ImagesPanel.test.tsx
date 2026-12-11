import { act, fireEvent, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'

import { placeReferenceImage } from '@europe-historical-atlas/core/editor/referenceImage'

import { testStore } from '../../../canvas/testGestureContext'
import { renderInEnglish } from '../../testing/renderInEnglish'

import { ImagesPanel } from './ImagesPanel'

/*
 * The binding, over a real store: the list reads the images, the rows' name selects (in the mode only), the slider
 * previews and the end of its gesture records, the bin takes an image off — each a step of the history.
 */

const OPEN = { kind: 'add-image', label: 'open' }

/**
 * Mount the panel over a real store holding two images.
 * @returns the store and a user
 */
function mount() {
  const store = testStore()
  store
    .getState()
    .addImage(placeReferenceImage('a', 'plate-a.png', { width: 10, height: 10 }, [0, 0], 1), OPEN)
  store
    .getState()
    .addImage(placeReferenceImage('b', 'plate-b.png', { width: 10, height: 10 }, [0, 0], 1), OPEN)
  renderInEnglish(<ImagesPanel store={store} />)
  return { store, user: userEvent.setup() }
}

/**
 * The panel with the images edited and the first image selected.
 * @returns the store and a user
 */
function mountSelected() {
  const shared = mount()
  act(() => {
    shared.store.getState().setImageMode(true)
    shared.store.getState().selectImage('a')
  })
  return shared
}

describe('ImagesPanel', () => {
  describe('happy path', () => {
    it('lists the images, the one laid over the others first', () => {
      mount()
      const names = screen.getAllByRole('button', { name: /^Select / }).map((b) => b.textContent)

      expect(names).toEqual(['plate-b.png', 'plate-a.png'])
    })

    it('selects an image on its name while the images are edited', async () => {
      const { store, user } = mount()
      act(() => {
        store.getState().setImageMode(true)
      })
      await user.click(screen.getByRole('button', { name: 'Select plate-a.png' }))

      expect(store.getState().selectedImageId).toBe('a')
    })

    it('takes an image off on its bin, as a step the history names', async () => {
      const { store, user } = mount()
      await user.click(screen.getByRole('button', { name: 'Remove plate-a.png' }))

      expect(store.getState().images.map((image) => image.id)).toEqual(['b'])
      expect(store.getState().undoLabel).toBe('remove the image plate-a.png')
    })
  })

  describe('variants', () => {
    it('shows the opacity at once and records one step when the slider is let go', () => {
      const { store } = mount()
      const slider = screen.getByRole('slider', { name: 'Opacity: plate-a.png' })
      const rows = store.getState().rows.length
      fireEvent.change(slider, { target: { value: '60' } })
      fireEvent.change(slider, { target: { value: '30' } })

      expect(store.getState().images[0]?.opacity).toBe(30)
      expect(store.getState().rows).toHaveLength(rows)

      fireEvent.pointerUp(slider)
      fireEvent.keyUp(slider, { key: 'ArrowRight' })

      expect(store.getState().rows).toHaveLength(rows + 1)
      expect(store.getState().undoLabel).toBe('set the opacity of plate-a.png')
    })

    it('says no image when there is none', () => {
      const store = testStore()
      renderInEnglish(<ImagesPanel store={store} />)

      expect(screen.getByText('No image. File › Open an image…')).toBeTruthy()
    })
  })

  describe('edge cases', () => {
    it('does not let an image be selected while the map is being edited', () => {
      mount()

      const names = screen.getAllByRole('button', { name: /^Select / })
      expect(names.every((button) => (button as HTMLButtonElement).disabled)).toBe(true)
    })

    it('records no step for a slider let go without having moved', () => {
      const { store } = mount()
      const rows = store.getState().rows.length
      const slider = screen.getByRole('slider', { name: 'Opacity: plate-a.png' })
      fireEvent.pointerUp(slider)
      fireEvent.keyUp(slider, { key: 'ArrowRight' })

      expect(store.getState().rows).toHaveLength(rows)
    })

    it('undoes an opacity back to what it was', () => {
      const { store } = mount()
      const slider = screen.getByRole('slider', { name: 'Opacity: plate-a.png' })
      fireEvent.change(slider, { target: { value: '30' } })
      fireEvent.pointerUp(slider)
      fireEvent.keyUp(slider, { key: 'ArrowRight' })
      act(() => {
        store.getState().undo()
      })

      expect(store.getState().images[0]?.opacity).toBe(100)
    })
  })

  describe('the envelope of the image selected (EHA-699)', () => {
    it('shows no envelope while the map is edited, nor with no image selected', () => {
      const { store } = mount()
      expect(screen.queryByRole('group', { name: /^Envelope of/ })).toBeNull()

      act(() => {
        store.getState().setImageMode(true)
      })
      expect(screen.queryByRole('group', { name: /^Envelope of/ })).toBeNull()
    })

    it('offers the three styles for the image selected, none pressed', () => {
      mountSelected()
      const group = screen.getByRole('group', { name: 'Envelope of plate-a.png' })
      const pressed = ['None', 'Arc', 'Cone'].map(
        (name) => group.querySelector(`button[aria-pressed="true"]`)?.textContent === name
      )

      expect(pressed).toEqual([true, false, false])
      expect(screen.queryByRole('slider', { name: 'Bend' })).toBeNull()
    })

    it('lays a neutral arc on the style’s button, as one step the history names, and shows its three sliders', async () => {
      const { store, user } = mountSelected()
      const rows = store.getState().rows.length
      await user.click(screen.getByRole('button', { name: 'Arc' }))

      expect(store.getState().images[0]?.warp).toEqual({
        style: 'arc',
        axis: 'horizontal',
        bend: 0,
        horizontal: 0,
        vertical: 0,
      })
      expect(store.getState().rows).toHaveLength(rows + 1)
      expect(store.getState().undoLabel).toBe('change the envelope of plate-a.png')
      expect(screen.getAllByRole('slider').map((each) => each.getAttribute('aria-label'))).toEqual(
        expect.arrayContaining(['Bend', 'Horizontal distortion', 'Vertical distortion'])
      )
    })

    it('bends the arc down the height on the vertical axis, as one step, and offers the axis only for an arc', async () => {
      const { store, user } = mountSelected()
      expect(screen.queryByRole('button', { name: 'Vertical' })).toBeNull()
      await user.click(screen.getByRole('button', { name: 'Arc' }))
      const rows = store.getState().rows.length
      await user.click(screen.getByRole('button', { name: 'Vertical' }))

      expect(store.getState().images[0]?.warp).toMatchObject({ style: 'arc', axis: 'vertical' })
      expect(store.getState().rows).toHaveLength(rows + 1)

      await user.click(screen.getByRole('button', { name: 'Cone' }))
      expect(screen.queryByRole('button', { name: 'Vertical' })).toBeNull()
    })

    it('records nothing when the style or the axis already pressed is pressed again', async () => {
      const { store, user } = mountSelected()
      const rows = store.getState().rows.length
      await user.click(screen.getByRole('button', { name: 'None' }))
      expect(store.getState().rows).toHaveLength(rows)

      await user.click(screen.getByRole('button', { name: 'Arc' }))
      const slider = screen.getByRole('slider', { name: 'Bend' })
      fireEvent.change(slider, { target: { value: '40' } })
      fireEvent.pointerUp(slider)
      fireEvent.keyUp(slider, { key: 'ArrowRight' })
      const steps = store.getState().rows.length
      await user.click(screen.getByRole('button', { name: 'Arc' }))
      await user.click(screen.getByRole('button', { name: 'Horizontal' }))

      expect(store.getState().rows).toHaveLength(steps)
      expect(store.getState().images[0]?.warp).toMatchObject({ bend: 40, axis: 'horizontal' })
    })

    it('offers the cone’s two sliders, and none of the arc’s', async () => {
      const { user } = mountSelected()
      await user.click(screen.getByRole('button', { name: 'Cone' }))

      expect(screen.getByRole('slider', { name: 'Curvature' })).toBeTruthy()
      expect(screen.getByRole('slider', { name: 'Central meridian' })).toBeTruthy()
      expect(screen.queryByRole('slider', { name: 'Bend' })).toBeNull()
    })

    it('shows a bend at once and records one step when the slider is let go', async () => {
      const { store, user } = mountSelected()
      await user.click(screen.getByRole('button', { name: 'Arc' }))
      const rows = store.getState().rows.length
      const slider = screen.getByRole('slider', { name: 'Bend' })
      fireEvent.change(slider, { target: { value: '20' } })
      fireEvent.change(slider, { target: { value: '45' } })

      expect(store.getState().images[0]?.warp).toMatchObject({
        style: 'arc',
        axis: 'horizontal',
        bend: 45,
      })
      expect(store.getState().rows).toHaveLength(rows)

      fireEvent.pointerUp(slider)
      fireEvent.keyUp(slider, { key: 'ArrowRight' })

      expect(store.getState().rows).toHaveLength(rows + 1)
      expect(store.getState().undoLabel).toBe('warp the image plate-a.png')
    })

    it('flattens the image on « None », and an undo brings the arc back', async () => {
      const { store, user } = mountSelected()
      await user.click(screen.getByRole('button', { name: 'Arc' }))
      await user.click(screen.getByRole('button', { name: 'None' }))

      expect(store.getState().images[0]?.warp).toBeUndefined()
      act(() => {
        store.getState().undo()
      })
      expect(store.getState().images[0]?.warp?.style).toBe('arc')
    })

    it('records no step for a slider let go without having moved', async () => {
      const { store, user } = mountSelected()
      await user.click(screen.getByRole('button', { name: 'Arc' }))
      const rows = store.getState().rows.length
      const slider = screen.getByRole('slider', { name: 'Bend' })
      fireEvent.pointerUp(slider)
      fireEvent.keyUp(slider, { key: 'ArrowRight' })

      expect(store.getState().rows).toHaveLength(rows)
    })
  })
})
