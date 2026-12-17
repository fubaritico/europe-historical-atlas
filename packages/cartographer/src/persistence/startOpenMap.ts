import { autosaveFollowsSession } from './autosaveFollowsSession'
import { AUTOSAVE_DELAY_MS, createAutosaveKeeper } from './autosaveKeeper'
import { writeCopyThenMap } from './autosaveWrite'
import { followMapOpening } from './mapOpening'

import type { AlarmBoard } from './alarmBoard'
import type { FollowedSession } from './autosaveFollowsSession'
import type { AutosaveKeeperDeps } from './autosaveKeeper'
import type { AutosaveWrites } from './autosaveWrite'
import type { TabMapKeeper } from './openMapStorage'
import type { YearSession } from './yearSession'

/** What the map open at the page's start needs. */
export interface OpenMapDeps {
  /** The map on disk: read once, saved silently by the automatic save. */
  session: Pick<YearSession, 'openOnStartup' | 'saveSilently' | 'map' | 'phase'>
  /** The automatic save's store, clock, timers and words, and its copy kept or not. */
  autosave: Omit<AutosaveKeeperDeps, 'write' | 'map' | 'delayMs'> & Omit<AutosaveWrites, 'saveMap'>
  /** Who is signed in: the automatic save runs only while someone is (CARTO-535). */
  signedIn: FollowedSession
  /** Show the cities of the year the page holds, once the map is read or refused (CMS-676). */
  showCities: () => void
  /** The backdrop prepared, rejecting when it failed. */
  backdrop: Promise<unknown>
  /**
   * Say the map opening, or settled — the menus greyed meanwhile (CARTO-600).
   * @param opening - whether it is still opening
   */
  setOpening: (opening: boolean) => void
  /** The error dialogue's board, where a failed backdrop is said. */
  alarms: Pick<AlarmBoard, 'raise'>
  /** The map kept in the tab: none once a map could not be opened, with no reload. */
  tabMap: Pick<TabMapKeeper, 'follow'>
  /** The map's name the chrome reads, declared here structurally: `null` shows the start screen. */
  mapName: {
    /**
     * Change the name.
     * @param map - the map the page is now, or `null` for none
     */
    set: (map: string | null) => void
  }
}

/**
 * Open the map the page is, at its start: read it, then let the automatic save follow the session and show the year's
 * cities; the menus greyed until it is read and its backdrop prepared, a failed backdrop said in the dialogue, and a map
 * that could not be opened whole closed (CARTO-600). Out of `main.tsx`, which holds the wiring of the whole page.
 * @param deps - the map, the automatic save, the session, the backdrop and where to say things
 * @returns once the opening is settled
 */
export function startOpenMap(deps: OpenMapDeps): Promise<void> {
  const { session, autosave } = deps
  const keeper = createAutosaveKeeper({
    ...autosave,
    delayMs: AUTOSAVE_DELAY_MS,
    // The copy `<map>.autosave.<date>` when kept, then the map open itself (the dev, 2026-11-02 and 2026-11-28).
    write: writeCopyThenMap({
      keepCopy: autosave.keepCopy,
      saveCopy: autosave.saveCopy,
      saveMap: () => session.saveSilently(),
    }),
    map: () => session.map(),
  })
  // A map closed at its opening (CARTO-600) is never saved again, whoever signs in afterwards.
  const state = { closed: false }
  // It runs while the map is open and someone is signed in — or was, until a session expired mid-drawing — and stops
  // while nobody is (CARTO-535, the dev's table of 2026-11-25)
  const follower = autosaveFollowsSession(
    keeper,
    deps.signedIn,
    () => !state.closed && session.phase() === 'ready'
  )
  // The map read or refused, the year the page holds is the one whose cities are shown (CMS-676).
  const read = session.openOnStartup().finally(deps.showCities)
  // Apart from the read: a fault of the automatic save is its own, never taken for a map that could not be read.
  read.then(follower.follow).catch((error: unknown) => {
    console.error('[Cartographer] the automatic save could not start:', error)
  })
  return followMapOpening({
    read,
    backdrop: deps.backdrop,
    opened: () => session.phase() === 'ready',
    // No reload, so the dialogue saying why stays, over the start screen (CARTO-600); nothing saved of a map not shown.
    close: () => {
      state.closed = true
      follower.stop()
      deps.tabMap.follow(null)
      deps.mapName.set(null)
    },
    setOpening: deps.setOpening,
    backdropFailed: () => {
      deps.alarms.raise({
        topic: 'year',
        text: autosave.words().t('backdropFailed'),
        sign: 'error',
      })
    },
  })
}
