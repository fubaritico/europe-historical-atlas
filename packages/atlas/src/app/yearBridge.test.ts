import { describe, expect, it, vi } from 'vitest'

import { createAtlasStore } from '@europe-historical-atlas/ui/state/atlasStore'

import { bridgeYear } from './yearBridge'

/** Node's process, which runs these tests — the atlas has no Node types, so only what is used is declared. */
const nodeProcess = (
  globalThis as unknown as {
    process: {
      on: (name: 'unhandledRejection', listener: (reason: unknown) => void) => void
      off: (name: 'unhandledRejection', listener: (reason: unknown) => void) => void
    }
  }
).process

const flush = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0))

/**
 * A map that draws the year it is set to when told, over a store started on 1100.
 * @returns the store, the map's year, how to finish, fail or throw the drawing in flight, and the unsubscription
 */
function setup() {
  const store = createAtlasStore()
  store.getState().started([1100, 1200, 1300], 1100)
  const map = { set: 1100, drawn: 1100 as number | null }
  const drawings: {
    finish: () => void
    failTold: () => void
    fail: (error: unknown) => void
  }[] = []
  const draw = vi.fn(
    () =>
      new Promise<void>((resolve, reject) => {
        const year = map.set
        drawings.push({
          finish: () => {
            map.drawn = year
            resolve()
          },
          // As `rebuildPolitical` fails: the failure told by its own notice, the promise resolved, nothing new drawn.
          failTold: resolve,
          fail: reject,
        })
      })
  )
  const setYear = vi.fn((year: number) => {
    map.set = year
  })
  const cancel = vi.fn()
  const stop = bridgeYear({ store, setYear, draw, cancel, drawnYear: () => map.drawn })
  return { store, map, drawings, draw, setYear, cancel, stop }
}

// ATLAS-392: a year requested in the store is drawn on the map, and the request settled.
describe('bridgeYear', () => {
  describe('happy path', () => {
    it('sets and draws the year asked, then shows it and ends the request', async () => {
      const { store, drawings, setYear, draw } = setup()
      store.getState().requestYear(1200)
      expect(setYear).toHaveBeenCalledWith(1200)
      expect(draw).toHaveBeenCalledTimes(1)
      drawings[0]?.finish()
      await flush()
      expect(store.getState()).toMatchObject({ shownYear: 1200, requested: null })
    })
  })

  describe('variants', () => {
    it('draws nothing when a request ends — only a year asked starts a drawing', async () => {
      const { store, drawings, draw } = setup()
      store.getState().requestYear(1200)
      drawings[0]?.finish()
      await flush()
      expect(draw).toHaveBeenCalledTimes(1)
      expect(store.getState().requested).toBeNull()
    })
  })

  describe('managed errors', () => {
    it('ends a request whose drawing failed on the year still drawn — the map says the failure itself', async () => {
      const { store, drawings } = setup()
      store.getState().requestYear(1200)
      drawings[0]?.failTold()
      await flush()
      expect(store.getState()).toMatchObject({ shownYear: 1100, requested: null })
    })
  })

  describe('unmanaged errors', () => {
    it('ends the request on an unexpected rejection, then lets it through to the error net', async () => {
      const failure = new Error('drawing broke')
      const rejections: unknown[] = []
      const onRejection = (reason: unknown): void => {
        rejections.push(reason)
      }
      nodeProcess.on('unhandledRejection', onRejection)
      const { store, drawings } = setup()
      store.getState().requestYear(1200)
      drawings[0]?.fail(failure)
      await flush()
      await flush()
      nodeProcess.off('unhandledRejection', onRejection)
      expect(store.getState()).toMatchObject({ shownYear: 1100, requested: null })
      expect(rejections).toEqual([failure])
    })
  })

  describe('edge cases', () => {
    // ATLAS-641: the reader goes back to the map on screen while another loads — that one is given up.
    it('gives up the drawing in flight, draws nothing, and ends the request, when the year on the map is asked', () => {
      const { store, draw, cancel } = setup()
      store.getState().requestYear(1200)
      store.getState().requestYear(1100)
      expect([draw.mock.calls.length, cancel.mock.calls.length]).toEqual([1, 1])
      expect(store.getState()).toMatchObject({ shownYear: 1100, requested: null })
    })

    it('shows the newest year when a request overtakes one in flight, never the older', async () => {
      const { store, drawings } = setup()
      store.getState().requestYear(1200)
      store.getState().requestYear(1300)
      // The older drawing ends first, overtaken: the map is drawing 1300 meanwhile.
      drawings[0]?.finish()
      await flush()
      expect(store.getState()).toMatchObject({ shownYear: 1100, requested: { year: 1300 } })
      drawings[1]?.finish()
      await flush()
      expect(store.getState()).toMatchObject({ shownYear: 1300, requested: null })
    })

    // Copilot's review of PR #5: the newest drawing settles while an older one still unwinds — the older's journey
    // must not make a redraw of the map now on screen read as a going back.
    // 1200 asked then 1300: 1300 is drawn first while 1200 still unwinds. The dev panel then asks 1300 again (a tunable
    // moved): it must be redrawn — three drawings, nothing given up — not read as a going back.
    it('redraws the year on the map after the newest drawing settled, an older one still unwinding', async () => {
      const { store, drawings, draw, cancel } = setup()
      store.getState().requestYear(1200)
      store.getState().requestYear(1300)
      drawings[1]?.finish()
      await flush()
      expect(store.getState()).toMatchObject({ shownYear: 1300, requested: null })
      store.getState().requestYear(1300)
      expect([draw.mock.calls.length, cancel.mock.calls.length]).toEqual([3, 0])
    })

    it('draws a year requested again while it is drawn, with the tunables set since (review ARCH-002)', async () => {
      const { store, drawings, draw } = setup()
      store.getState().requestYear(1200)
      store.getState().requestYear(1200)
      expect(draw).toHaveBeenCalledTimes(2)
      drawings[0]?.finish()
      await flush()
      expect(store.getState().requested?.year).toBe(1200)
      drawings[1]?.finish()
      await flush()
      expect(store.getState()).toMatchObject({ shownYear: 1200, requested: null })
    })

    // Review QUAL-001: the dev panel's tunables ask the year on screen again — with nothing in flight, it is drawn.
    it('draws the year on the map asked again when nothing is being drawn, giving nothing up', () => {
      const { store, draw, cancel } = setup()
      store.getState().requestYear(1100)
      expect([draw.mock.calls.length, cancel.mock.calls.length]).toEqual([1, 0])
    })

    // Review QUAL-001: two tunables released one after the other — the second redraw never reads as a going back.
    it('draws the year on the map asked while it is being redrawn, giving nothing up', () => {
      const { store, draw, cancel } = setup()
      store.getState().requestYear(1100)
      store.getState().requestYear(1100)
      expect([draw.mock.calls.length, cancel.mock.calls.length]).toEqual([2, 0])
    })

    it('draws the year on the map asked right after a going back, while the drawing given up still unwinds', () => {
      const { store, draw, cancel } = setup()
      store.getState().requestYear(1200)
      store.getState().requestYear(1100)
      store.getState().requestYear(1100)
      expect([draw.mock.calls.length, cancel.mock.calls.length]).toEqual([2, 1])
    })

    it('hears nothing more once stopped', () => {
      const { store, stop, draw } = setup()
      stop()
      store.getState().requestYear(1200)
      expect(draw).not.toHaveBeenCalled()
    })
  })
})
