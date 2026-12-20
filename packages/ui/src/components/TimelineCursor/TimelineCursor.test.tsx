import { act, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { catalogueMismatches } from '@europe-historical-atlas/core/i18n/catalogue'
import { createLocaleStore } from '@europe-historical-atlas/core/i18n/localeStore'

import { LocaleProvider } from '../LocaleProvider'

import { TIMELINE_CURSOR_MESSAGES } from './i18n'
import { TimelineCursor } from './TimelineCursor'

import type { ReactElement } from 'react'

const MAPS = [500, 1100, 1200, 1300, 1400]
const SPAN = { start: 500, end: 1500 }

beforeEach(() => {
  // jsdom has no pointer capture (the Cartographer's `Dock.test.tsx`, same stand-in).
  Element.prototype.setPointerCapture = vi.fn()
  Element.prototype.releasePointerCapture = vi.fn()
  Element.prototype.hasPointerCapture = vi.fn(() => true)
})

afterEach(() => {
  vi.restoreAllMocks()
})

/**
 * The cursor in the page's language.
 * @param element - the cursor
 * @returns it, wrapped
 */
function inLocale(element: ReactElement) {
  return <LocaleProvider store={createLocaleStore('fr')}>{element}</LocaleProvider>
}

/**
 * A cursor on a track 1000 px wide from the viewport's edge, so a pixel is a year from 500 — and a reader's hand on it.
 * @param year - the year of the map named
 * @param busy - whether it loads
 * @returns the reader, the choice's spy, the slider, its line, a re-render, and the gestures
 */
function setup(year = 1100, busy = false) {
  const user = userEvent.setup()
  const onChoose = vi.fn()
  const cursor = (y: number, b: boolean) =>
    inLocale(<TimelineCursor span={SPAN} mapYears={MAPS} year={y} busy={b} onChoose={onChoose} />)
  const view = render(cursor(year, busy))
  const slider = screen.getByRole('slider')
  vi.spyOn(slider, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 1000, 34))
  const line = slider.querySelector<HTMLElement>('.atlas-timeline-cursor__line')
  if (line === null) throw new Error('the cursor has no line')
  return {
    user,
    onChoose,
    slider,
    line,
    rerender: (y: number, b = false) => {
      view.rerender(cursor(y, b))
    },
    /** Press the mouse's main button at `x`. */
    press: (x: number, keys = '[MouseLeft>]') =>
      user.pointer({ keys, target: slider, coords: { clientX: x } }),
    /** Move the pointer held to `x`. */
    move: (x: number, pointerName?: string) =>
      user.pointer({
        target: slider,
        coords: { clientX: x },
        ...(pointerName === undefined ? {} : { pointerName }),
      }),
    /** Let the mouse's main button go. */
    release: (keys = '[/MouseLeft]') => user.pointer({ keys, target: slider }),
  }
}

/**
 * The keys a listener on the window heard — the map's camera listens there.
 * @returns the keys, and how to stop listening
 */
function windowKeys() {
  const heard: string[] = []
  const listen = (event: KeyboardEvent): void => {
    heard.push(event.key)
  }
  window.addEventListener('keydown', listen)
  return {
    heard,
    stop: () => {
      window.removeEventListener('keydown', listen)
    },
  }
}

// How to read these tests: the track is 1000 px wide over 500–1500, so a pointer at x px is the year 500 + x (600 px is
// 1100, 720 px is 1220). The maps are 500, 1100, 1200, 1300 and 1400; a date shows the latest map at or before it.
// `onChoose` is the store's « ask for this map »; `rerender(year)` plays the store naming another map; the line's
// `left` is where the reader sees the cursor.
describe('TimelineCursor', () => {
  describe('happy path', () => {
    // At rest, the cursor stands on the map named and tells a screen reader which one.
    it('stands on the year of the map named', () => {
      const { line, slider } = setup(1100)
      // 1100 is 60 % along 500–1500.
      expect(line.style.left).toBe('60%')
      expect(slider.getAttribute('aria-valuenow')).toBe('1100')
      expect(slider.getAttribute('aria-valuetext')).toBe('Carte de 1100')
    })

    // The line glides to a new map, but not while it is dragged: the drag marks it, and lets go of the mark at release.
    it('marks the line while it is dragged, so it follows the pointer without gliding', async () => {
      const { line, press, release } = setup(1100)
      expect(line.dataset.dragging).toBeUndefined()
      await press(600)
      expect(line.dataset.dragging).toBe('')
      await release()
      expect(line.dataset.dragging).toBeUndefined()
    })

    // A screen reader is told the values the cursor can name: the first and last maps, not the ruler's ends.
    it('tells a screen reader the first and the last map as its bounds, not the ruler’s span', () => {
      const { slider } = setup(1100)
      expect([slider.getAttribute('aria-valuemin'), slider.getAttribute('aria-valuemax')]).toEqual([
        '500',
        '1400',
      ])
    })

    // The heart of the trial: dragging asks a map each time the pointer enters another map's years, never twice.
    it('asks each map the pointer enters while dragged, once each', async () => {
      const { onChoose, press, move } = setup(1100)
      // Pressed on 1100 (the map named): nothing to ask.
      await press(600)
      // 1220 enters 1200's years: 1200 asked. 1250 is still 1200's: nothing more. 1450 enters 1400's: 1400 asked.
      await move(720)
      await move(750)
      await move(950)
      expect(onChoose.mock.calls).toEqual([[1200], [1400]])
    })
  })

  describe('variants', () => {
    // During a drag the line belongs to the pointer: the store naming the map asked must not pull it back.
    it('moves the line under the pointer during the drag, whatever the map named becomes', async () => {
      const { line, rerender, press, move } = setup(1100)
      await press(600)
      await move(720)
      // The store now names 1200, the map asked, loading.
      rerender(1200, true)
      // The line stays under the pointer, at 1220 — not snapped to 1200.
      expect(line.style.left).toBe('72%')
    })

    // Let go, the cursor stays where the reader left it, as long as that date still shows the map named.
    it('stays on the date it was left on while that date shows the map named', async () => {
      const { line, rerender, press, move, release } = setup(1100)
      // Dragged to 1450: 1400 asked, and the store names it.
      await press(600)
      await move(950)
      rerender(1400, true)
      await release()
      // The cursor rests on 1450, not on 1400.
      expect(line.style.left).toBe('95%')
    })

    // Another gesture (the century's selector) names another map: the cursor goes to that map's year.
    it('goes to the map named when another gesture changed it', async () => {
      const { line, rerender, press, release } = setup(1100)
      // Left on 1150, which shows 1100.
      await press(650)
      await release()
      // The selector names 1300.
      rerender(1300)
      expect(line.style.left).toBe('80%')
    })

    // The date it was left on is forgotten for good: when its map comes back later, the cursor is on that map's year.
    it('forgets the date it was left on once another map is named, even when that map comes back', async () => {
      const { line, rerender, press, release } = setup(1100)
      // Left on 1150.
      await press(650)
      await release()
      expect(line.style.left).toBe('65%')
      // The selector goes to 1200, then back to 1100.
      rerender(1200)
      rerender(1100)
      // On 1100 itself, not back on 1150.
      expect(line.style.left).toBe('60%')
    })

    // ‹alt ←›, ‹cmd →›, ‹ctrl home› are the browser's (back a page…): the cursor lets them go, asks nothing.
    // Copilot, PR #8: the map's camera reads the arrows on the window and prevents their default — a modified key that
    // reached it would lose ‹alt ←›, the browser's Back.
    it('leaves a key held with a modifier to the browser, its default kept and the map’s camera never told', () => {
      const { onChoose, slider } = setup(1100)
      slider.focus()
      const keys = windowKeys()
      const kept = [
        fireEvent.keyDown(slider, { key: 'ArrowLeft', altKey: true }),
        fireEvent.keyDown(slider, { key: 'ArrowRight', metaKey: true }),
        fireEvent.keyDown(slider, { key: 'Home', ctrlKey: true }),
      ]
      keys.stop()
      expect([kept, keys.heard, onChoose.mock.calls]).toEqual([[true, true, true], [], []])
    })

    // From the keyboard the cursor goes map to map, and its keys never reach the map's camera (which reads arrows too).
    it('goes from map to map with the keys, kept from the map’s camera', async () => {
      const { user, onChoose, slider } = setup(1100)
      // Focused by a click, as a reader would; the click's own ask is not this test's.
      await user.click(slider)
      onChoose.mockClear()
      const keys = windowKeys()
      // ‹→›: the map after 1100. ‹end›: the last map.
      await user.keyboard('{ArrowRight}{End}')
      keys.stop()
      expect(onChoose.mock.calls).toEqual([[1200], [1400]])
      // Nothing reached the window: the camera did not move.
      expect(keys.heard).toEqual([])
    })

    // While the map asked loads, a screen reader hears so.
    it('says the map loading', () => {
      const { slider } = setup(1200, true)
      expect(slider.getAttribute('aria-valuetext')).toBe('Chargement de la carte de 1200')
      expect(slider.getAttribute('aria-busy')).toBe('true')
    })

    // Every text exists in French and in English.
    it('has every message in both languages', () => {
      expect(catalogueMismatches(TIMELINE_CURSOR_MESSAGES)).toEqual([])
    })
  })

  describe('managed errors', () => {
    // A key the cursor has no use for (‹+›, the map's zoom) goes on to the map.
    it('leaves a key that is not its own to the map', async () => {
      const { user, onChoose, slider } = setup(1100)
      slider.focus()
      const keys = windowKeys()
      await user.keyboard('+')
      keys.stop()
      expect(keys.heard).toEqual(['+'])
      expect(onChoose).not.toHaveBeenCalled()
    })

    // ‹→› on the last map: there is nowhere to go, but the key is still the cursor's — the camera must not pan.
    it('keeps its key with no map that way, and asks nothing', async () => {
      const { user, onChoose, slider } = setup(1400)
      slider.focus()
      const keys = windowKeys()
      await user.keyboard('{ArrowRight}')
      keys.stop()
      expect(keys.heard).toEqual([])
      expect(onChoose).not.toHaveBeenCalled()
    })

    // A track not laid out (no width) cannot be read: the press is refused and said once in the console, not per move.
    it('refuses a press on a track of no width, and says so', async () => {
      const { onChoose, slider, press, move } = setup(1100)
      vi.spyOn(slider, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 0, 0))
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      await press(600)
      await move(900)
      expect(onChoose).not.toHaveBeenCalled()
      expect(warn).toHaveBeenCalledTimes(1)
    })
  })

  describe('unmanaged errors', () => {
    // A pointer passing over the ruler without a press does nothing.
    it('ignores a move with no press before it', async () => {
      const { onChoose, move } = setup(1100)
      await move(900)
      expect(onChoose).not.toHaveBeenCalled()
    })
  })

  describe('edge cases', () => {
    // A right click (the context menu) does not drag.
    it('ignores a press of another button than the main one', async () => {
      const { onChoose, press, move } = setup(1100)
      await press(900, '[MouseRight>]')
      await move(950)
      expect(onChoose).not.toHaveBeenCalled()
    })

    // Dragged far past the ruler's right end: held at the end, on the last map.
    it('holds a pointer dragged past the ruler’s end on the last map', async () => {
      const { onChoose, line, press, move } = setup(1100)
      await press(600)
      await move(4000)
      expect(onChoose.mock.calls).toEqual([[1400]])
      expect(line.style.left).toBe('100%')
    })

    // Before the first map a date shows no map (the dev's call, what to show there): nothing is asked, and once let
    // go the cursor goes back to the map named.
    it('asks nothing for a date before the first map, and goes back to the map named once let go', async () => {
      // A ruler of 1100–1300 over 200 px whose first map is 1150: 20 px is 1120, before it.
      const user = userEvent.setup()
      const onChoose = vi.fn()
      render(
        inLocale(
          <TimelineCursor
            span={{ start: 1100, end: 1300 }}
            mapYears={[1150, 1250]}
            year={1150}
            busy={false}
            onChoose={onChoose}
          />
        )
      )
      const slider = screen.getByRole('slider')
      vi.spyOn(slider, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 200, 34))
      const line = slider.querySelector<HTMLElement>('.atlas-timeline-cursor__line')
      // Pressed at 1120: the line follows the pointer there…
      await user.pointer({ keys: '[MouseLeft>]', target: slider, coords: { clientX: 20 } })
      expect(line?.style.left).toBe('10%')
      // …and let go, it goes back to 1150, the map named; nothing was asked.
      await user.pointer({ keys: '[/MouseLeft]', target: slider })
      expect(onChoose).not.toHaveBeenCalled()
      expect(line?.style.left).toBe('25%')
    })

    // Two fingers on the ruler: the one that started the drag leads, the second is ignored down to its release.
    it('follows the finger that started the drag only, a second one ignored', async () => {
      const { onChoose, press, move, release } = setup(1100)
      // First finger on 1100, second on 1450.
      await press(600, '[TouchA>]')
      await press(950, '[TouchB>]')
      // The second moves and lifts: nothing asked, and the drag goes on.
      await move(960, 'TouchB')
      await release('[/TouchB]')
      // The first moves to 1220: 1200 asked — the only ask.
      await move(720, 'TouchA')
      expect(onChoose.mock.calls).toEqual([[1200]])
    })

    // Copilot's review of PR #8: the window left during a drag, its release goes elsewhere — the next press still drags.
    it('ends a drag when the window is left, so the next press drags again', async () => {
      const { onChoose, line, press } = setup(1100)
      await press(600, '[TouchA>]')
      act(() => {
        window.dispatchEvent(new Event('blur'))
      })
      const marked = line.hasAttribute('data-dragging')
      await press(720, '[TouchB>]')
      expect([marked, onChoose.mock.calls]).toEqual([false, [[1200]]])
    })

    // Copilot's review of PR #11: the window left, the capture is let go too — the map's moves never come here again.
    it('lets the pointer’s capture go when the window is left during a drag', async () => {
      const { slider, press } = setup(1100)
      vi.spyOn(slider, 'hasPointerCapture').mockReturnValue(true)
      const release = vi.spyOn(slider, 'releasePointerCapture').mockImplementation(() => undefined)
      await press(600, '[TouchA>]')
      act(() => {
        window.dispatchEvent(new Event('blur'))
      })
      expect(release).toHaveBeenCalledTimes(1)
    })

    // The map asked fails while the pointer is still held: let go, the cursor is on the map still shown.
    it('goes back to the map shown when the map asked failed during the drag', async () => {
      const { line, rerender, press, move, release } = setup(1100)
      // Dragged to 1220: 1200 asked and loading.
      await press(600)
      await move(720)
      rerender(1200, true)
      // 1200 failed: the store names 1100 again while the pointer is still held.
      rerender(1100)
      await release()
      expect(line.style.left).toBe('60%')
    })

    // Back over the map it came from, the drag asks it again: the reader turned back.
    it('asks the map it left again after an ask in between, on its way back', async () => {
      const { onChoose, press, move } = setup(1100)
      // 1100 → 1220 (1200 asked) → 1120 (1100 asked again).
      await press(600)
      await move(720)
      await move(620)
      expect(onChoose.mock.calls).toEqual([[1200], [1100]])
    })
  })
})
