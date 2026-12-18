import type { AtlasStore } from '@europe-historical-atlas/ui/state/atlasStore'

/**
 * The map's side of the year (ATLAS-392): a year requested in the atlas's store is drawn on the map, and the request is
 * settled in the store once the drawing is over — whoever requested it, the interface or the dev panel.
 *
 * **A failure changes nothing here**: the map's drawing tells it itself (`loading/stages/political.ts`, the year's
 * notice) and leaves the year before on screen, so the request settles on the year still drawn — what the temporary
 * year switch did before the store (ATLAS-333). An unexpected rejection settles the request too, then goes on to the
 * atlas's error net.
 */

/** What the bridge needs of the map. */
export interface YearBridgeDeps {
  /** The atlas's store. */
  store: Pick<AtlasStore, 'getState' | 'subscribe'>
  /**
   * Set the year the map's drawing reads, and show it in the dev panel.
   * @param year - the year requested
   */
  setYear: (year: number) => void
  /** Draw the year set; settles when it is drawn, failed or overtaken. */
  draw: () => Promise<void>
  /** Give up the drawing under way — the year asked is the one on the map. */
  cancel: () => void
  /** The year now drawn on the map; `null` before any. */
  drawnYear: () => number | null
}

/**
 * Bridge the year requested in the store to the map. Each request is drawn, even one for the year already drawn — the
 * dev panel's political tunables ask the year on screen to draw it again: a request is a new object, so the
 * subscription hears it. **But the year on screen asked while another is being drawn gives that drawing up** (ATLAS-641:
 * the reader went back): nothing is drawn, the request settles at once.
 * @param deps - the store, and how the map sets, draws and tells its year
 * @returns the unsubscription
 */
export function bridgeYear(deps: YearBridgeDeps): () => void {
  // The drawings toward another year than the one on screen, not settled yet: only those are given up when the reader
  // goes back — a redraw of the year on screen (the dev panel's tunables) is never one (review QUAL-001). Let go of at
  // the cancel, not when the cancelled drawing unwinds, so a request right after it is read anew.
  const journeys = new Set<symbol>()
  return deps.store.subscribe(
    (state) => state.requested,
    (request) => {
      if (request === null) return
      const onScreen = request.year === deps.drawnYear()
      deps.setYear(request.year)
      // Back to the map on screen while another loads (ATLAS-641): that one is given up, nothing is drawn again.
      if (onScreen && journeys.size > 0) {
        journeys.clear()
        deps.cancel()
        deps.store.getState().yearSettled(request.serial, request.year)
        return
      }
      const journey = Symbol(String(request.year))
      if (!onScreen) journeys.add(journey)
      // `finally` passes a rejection on: settled first, so the century selector takes choices again, then the error net.
      void deps.draw().finally(() => {
        // The newest request over, every older drawing is overtaken: none is a journey any more (Copilot's review of
        // PR #5) — an older one ending lets go of its own only, never of a newer one.
        if (deps.store.getState().requested?.serial === request.serial) journeys.clear()
        else journeys.delete(journey)
        deps.store.getState().yearSettled(request.serial, deps.drawnYear())
      })
    }
  )
}
