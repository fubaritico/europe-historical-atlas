import { act, fireEvent, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { placeReferenceImage } from '@europe-historical-atlas/core/editor/referenceImage'

import { testStore } from '../../../canvas/testGestureContext'
import { renderInEnglish } from '../../testing/renderInEnglish'
import { ImageBakeContext } from '../../utils/imageBakeChannel'

import { ImagesPanel } from './ImagesPanel'

import type { ReactElement } from 'react'

/*
 * The binding, over a real store: the list reads the images, the rows' name selects (in the mode only), the slider
 * previews and the end of its gesture records, the bin takes an image off — each a step of the history.
 */

const OPEN = { kind: 'add-image', label: 'open' }

/**
 * The panel with the command that bakes an image provided, as the composition root does.
 * @param panel - the panel
 * @returns the panel under its provider
 */
function withBake(panel: ReactElement) {
  return <ImageBakeContext value={vi.fn()}>{panel}</ImageBakeContext>
}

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
  renderInEnglish(withBake(<ImagesPanel store={store} onResult={vi.fn()} />))
  return { store, user: userEvent.setup() }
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
      renderInEnglish(withBake(<ImagesPanel store={store} onResult={vi.fn()} />))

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
})

const plate = (id: string) =>
  placeReferenceImage(id, `plate-${id}.png`, { width: 10, height: 10 }, [0, 0], 1)

/**
 * A row's gear.
 * @param name - the image's file name
 * @returns the button
 */
function gear(name: string) {
  return screen.getByRole<HTMLButtonElement>('button', { name: `Settings of ${name}` })
}

/**
 * Whether an image's gear is off — `aria-disabled`, so it keeps the focus and its reason.
 * @param name - the image's file name
 * @returns `true` when off
 */
function isOff(name: string): boolean {
  return gear(name).getAttribute('aria-disabled') === 'true'
}

describe('the gear of a row', () => {
  const ARC = { style: 'arc', axis: 'horizontal', bend: 40 } as const

  /**
   * The panel over a store holding two images — the first bent under an arc, the second untouched — the images edited.
   * @returns the store and a user
   */
  function mountBent() {
    const store = testStore()
    store.getState().addImage({ ...plate('a'), warp: ARC }, OPEN)
    store.getState().addImage(plate('b'), OPEN)
    act(() => {
      store.getState().setImageMode(true)
    })
    renderInEnglish(withBake(<ImagesPanel store={store} onResult={vi.fn()} />))
    return { store, user: userEvent.setup() }
  }

  describe('happy path', () => {
    it('is off for an image nothing is set on, and on for a bent one', () => {
      mountBent()
      expect(isOff('plate-b.png')).toBe(true)
      expect(isOff('plate-a.png')).toBe(false)
    })

    it('opens the envelope and the transformation of its image under its row, and closes them again', async () => {
      const { user } = mountBent()
      expect(screen.queryByRole('spinbutton', { name: 'Width' })).toBeNull()
      await user.click(gear('plate-a.png'))
      expect(screen.getByRole('spinbutton', { name: 'Width' })).toBeTruthy()
      expect(screen.getByRole('button', { name: 'Reset' })).toBeTruthy()
      expect(gear('plate-a.png').getAttribute('aria-expanded')).toBe('true')
      await user.click(gear('plate-a.png'))
      expect(screen.queryByRole('spinbutton', { name: 'Width' })).toBeNull()
    })

    it('sets the image of its own row, whichever is selected, as one step', async () => {
      const { store, user } = mountBent()
      await user.click(gear('plate-a.png'))
      await user.click(screen.getByRole('button', { name: 'Reset' }))
      expect(store.getState().images[0]?.warp).toBeUndefined()
      expect(store.getState().undoLabel).toBe('reset the envelope of plate-a.png')
    })
  })

  describe('edge cases', () => {
    it('is off while the images are not edited, and shows no settings', () => {
      const { store } = mountBent()
      act(() => {
        store.getState().setImageMode(false)
      })
      expect(isOff('plate-a.png')).toBe(true)
    })

    it('stays on to be closed when what made it on is taken off', async () => {
      const { user } = mountBent()
      await user.click(gear('plate-a.png'))
      await user.click(screen.getByRole('button', { name: 'Reset' }))
      expect(isOff('plate-a.png')).toBe(false)
      await user.click(gear('plate-a.png'))
      expect(screen.queryByRole('spinbutton', { name: 'Width' })).toBeNull()
      expect(isOff('plate-a.png')).toBe(true)
    })

    it('does nothing when pressed off, and says why in the console', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      const { user } = mountBent()
      await user.click(gear('plate-b.png'))
      expect(screen.queryByRole('spinbutton', { name: 'Width' })).toBeNull()
      expect(warn).toHaveBeenCalledOnce()
      warn.mockRestore()
    })

    it('names the settings it opens for their image', async () => {
      const { user } = mountBent()
      await user.click(gear('plate-a.png'))
      expect(screen.getByRole('group', { name: 'Settings of plate-a.png' })).toBeTruthy()
    })
  })
})

describe('the hidden original of a merge', () => {
  const ARC = { style: 'arc', axis: 'horizontal', bend: 40 } as const
  const MERGE = { kind: 'bake-image', label: 'merge' }

  /**
   * The panel over a store holding a bent image whose settings are open under its row, the images edited.
   * @returns the store and a user
   */
  async function mountOpen() {
    const store = testStore()
    store.getState().addImage({ ...plate('a'), warp: ARC }, OPEN)
    act(() => {
      store.getState().setImageMode(true)
    })
    renderInEnglish(withBake(<ImagesPanel store={store} onResult={vi.fn()} />))
    const user = userEvent.setup()
    await user.click(gear('plate-a.png'))
    return { store, user }
  }

  it('closes the settings opened on it, and keeps its row greyed and inert', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const { store, user } = await mountOpen()
    act(() => {
      store.getState().mergeImage('a', { ...plate('m'), mergedFrom: 'a' }, MERGE)
    })
    expect(screen.queryByRole('group', { name: 'Settings of plate-a.png' })).toBeNull()
    expect(isOff('plate-a.png')).toBe(true)
    const name = screen.getByRole('button', { name: 'Select plate-a.png' })
    expect(name.getAttribute('aria-disabled')).toBe('true')
    await user.click(name)
    expect(store.getState().selectedImageId).toBeNull()
    expect(
      screen.getByRole<HTMLInputElement>('spinbutton', { name: 'Opacity: plate-a.png' }).disabled
    ).toBe(true)
    warn.mockRestore()
  })
})

/**
 * The panel over a store holding two images, `a` at the back, the images edited.
 * @returns the store and a user
 */
function mountTwo() {
  const store = testStore()
  store.getState().addImage(plate('a'), OPEN)
  store.getState().addImage(plate('b'), OPEN)
  act(() => {
    store.getState().setImageMode(true)
  })
  const onResult = vi.fn()
  renderInEnglish(withBake(<ImagesPanel store={store} onResult={onResult} />))
  return { store, onResult, user: userEvent.setup() }
}

describe('the lock and the menu of a row (CARTO-708)', () => {
  it('locks an image from its row, as one step, and unlocks it again', async () => {
    const { store, user } = mountTwo()
    const lock = screen.getByRole('button', { name: 'Lock plate-a.png' })

    await user.click(lock)
    expect(store.getState().images[0]?.locked).toBe(true)
    expect(lock.getAttribute('aria-pressed')).toBe('true')
    expect(store.getState().undoLabel).toBe('lock the image plate-a.png')
    await user.click(lock)
    expect(store.getState().images[0]?.locked).toBeUndefined()
  })

  it('opens on a right-click the lock and the four moves, and brings the image to the front', async () => {
    const { store, onResult, user } = mountTwo()
    fireEvent.contextMenu(screen.getByRole('button', { name: 'Select plate-a.png' }))

    expect(screen.getByRole('option', { name: 'Lock the image' })).toBeTruthy()
    await user.click(screen.getByRole('option', { name: /Bring to Front/ }))
    expect(store.getState().images.map((image) => image.id)).toEqual(['b', 'a'])
    expect(onResult).toHaveBeenCalledWith('Bring to Front — plate-a.png')
    expect(screen.queryByRole('option', { name: 'Lock the image' })).toBeNull()
  })

  it('locks the image from its menu', async () => {
    const { store, user } = mountTwo()
    fireEvent.contextMenu(screen.getByRole('button', { name: 'Select plate-b.png' }))
    await user.click(screen.getByRole('option', { name: 'Lock the image' }))

    expect(store.getState().images[1]?.locked).toBe(true)
  })

  it('keeps the lock and the menu of the hidden original of a merge out of use', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const { store, user } = mountTwo()
    act(() => {
      store
        .getState()
        .mergeImage('a', { ...plate('m'), mergedFrom: 'a' }, { kind: 'bake-image', label: 'merge' })
    })
    const lock = screen.getByRole('button', { name: 'Lock plate-a.png' })

    expect(lock.getAttribute('aria-disabled')).toBe('true')
    await user.click(lock)
    expect(store.getState().images[0]?.locked).toBeUndefined()
    fireEvent.contextMenu(screen.getByRole('button', { name: 'Select plate-a.png' }))
    expect(screen.queryByRole('option', { name: 'Lock the image' })).toBeNull()
    warn.mockRestore()
  })
})
