import { act, render, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'

import { createLocaleStore } from '@europe-historical-atlas/core/i18n/localeStore'

import { createAtlasStore, interfaceSideOf } from '../../state/atlasStore'
import { LocaleProvider } from '../LocaleProvider'

import { MessageDialog } from './MessageDialog'

// ATLAS-618, the dev, 2026-12-15: a message of the map in the frame, with « OK ».

/** The message of a year with no map. */
const NO_MAP = {
  title: 'L’atlas n’a pas de carte pour 1450.',
  text: 'Il s’ouvre sur la carte la plus proche, celle de 1400.',
}

/**
 * The window over a store, the atlas open or not.
 * @param open - whether the loading screen is gone
 * @returns the store and a user
 */
function mounted(open = true) {
  const store = createAtlasStore()
  if (open) store.getState().opened()
  render(
    <LocaleProvider store={createLocaleStore('fr')}>
      <MessageDialog side={interfaceSideOf(store)} />
    </LocaleProvider>
  )
  return { store, user: userEvent.setup() }
}

/**
 * The open window's contents.
 * @returns them, or `null` when no window is open
 */
function openWindow() {
  const node = document.querySelector<HTMLElement>('dialog[open]')
  return node === null ? null : within(node)
}

describe('MessageDialog', () => {
  describe('happy path', () => {
    it('says the message in the frame, its title in the band and its text under it', () => {
      const { store } = mounted()
      act(() => {
        store.getState().say(NO_MAP)
      })
      const window = openWindow()
      expect(window?.getByText(NO_MAP.title)).toBeTruthy()
      expect(window?.getByText(NO_MAP.text)).toBeTruthy()
      expect(document.querySelector('dialog[open] .fr')?.className.split(' ')).toContain('v-sceau')
    })

    it('closes on « OK », the message read', async () => {
      const { store, user } = mounted()
      act(() => {
        store.getState().say(NO_MAP)
      })
      const ok = openWindow()?.getByRole('button', { name: 'OK' })
      if (ok === undefined) throw new Error('no window open')
      await user.click(ok)
      expect([store.getState().message, openWindow()]).toEqual([null, null])
    })
  })

  describe('variants', () => {
    it('waits for the atlas to open: never over the loading screen', () => {
      const { store } = mounted(false)
      act(() => {
        store.getState().say(NO_MAP)
      })
      expect(openWindow()).toBeNull()
      act(() => {
        store.getState().opened()
      })
      expect(openWindow()?.getByText(NO_MAP.title)).toBeTruthy()
    })

    it('says a newer message in place of one not read', () => {
      const { store } = mounted()
      act(() => {
        store.getState().say(NO_MAP)
        store.getState().say({ title: 'Le lien n’a pas pu être lu entièrement.', text: '…' })
      })
      expect(openWindow()?.queryByText(NO_MAP.title)).toBeNull()
    })
  })

  // L3, L4: N/A — it shows what the store holds and tells one action.

  describe('edge cases', () => {
    it('shows nothing when there is no message', () => {
      mounted()
      expect(openWindow()).toBeNull()
    })
  })
})
