/**
 * What the map tells the reader of its loading: its progress and its opening, written into the store where the
 * interface's loading screen and cartouche read them (ATLAS-523), and somewhere to say a load failed — the notices,
 * still plain DOM, laid over the loading screen.
 *
 * Built together because a failure has to reach the right place and the choice is not free: a blocking failure means
 * there is no map behind the loading screen, so the screen stays up and the message lands on it, while a degraded one
 * is told over a map that works. Holding them apart is how a caller ends up deciding that per catch block.
 */

import { createErrorNet } from '../ui/errorNet'
import { createNoticeBoard } from '../ui/notice'

import { assetNotice } from './assetMessages'

import type { AtlasMessageKey } from '../i18n'
import type { ProgressPort } from './storeProgress'
import type { AssetKind } from '@europe-historical-atlas/core/data/assetError'
import type { Translate } from '@europe-historical-atlas/core/i18n/catalogue'

/** The map's surrounding interface. */
export interface MapUi {
  /**
   * The progress, driven by whatever is computing: shown on the loading screen while the atlas opens, in the
   * interface's cartouche for a map made after the first — the interface tells which.
   */
  readonly progress: ProgressPort
  /**
   * The first map is wholly laid: the loading screen gives way to it. Safe to call twice.
   * @returns nothing
   */
  dismissLoadingScreen: () => void
  /**
   * Tell the reader an asset failed, and keep the console line for whoever is looking at one.
   *
   * Whether it blocks or merely degrades is declared in `assetMessages`, never decided here: which
   * layers the map cannot do without is a product decision, not an accident of which catch this is.
   * @param asset - which asset family failed
   * @param error - whatever was caught
   * @returns nothing
   */
  reportAssetFailure: (asset: AssetKind, error: unknown) => void
  /**
   * Tell the reader that a year's generated map is not up to date (the dev, 2026-12-05, ATLAS-638): the files computed
   * ahead for it are missing or older than the map, so it was computed on the spot — the map is whole and right, only
   * slower to come. Told alike on the site and on the dev server; the console line is the caller's.
   * @param year - the year
   * @returns nothing
   */
  reportStaleMap: (year: number) => void
  /**
   * Tell the reader that tiles of a year's map were given up after their tries (the dev, 2026-12-14): the tier above
   * stands where they are missing, so the map is whole but coarser there. The window with « Réessayer » the dev chose is
   * ATLAS-395's, not built yet: until then, a notice — as every failure after the first map (`rules/error-handling.md`).
   * The console lines are the fetcher's.
   * @param year - the year
   * @returns nothing
   */
  reportTileFailure: (year: number) => void
  /** Unmount everything. */
  dispose: () => void
}

/** What the interface needs from its host. */
export interface MapUiOptions {
  /** Where to mount — normally the document body, over the canvas. */
  host: HTMLElement
  /**
   * Whether the app has been torn down. A load abandoned mid-flight must not post a notice onto a page
   * that is already gone.
   * @returns `true` once teardown has run
   */
  isDisposed: () => boolean
  /** The atlas's messages in the reader's language, chosen by the composition root. */
  translate: Translate<AtlasMessageKey>
  /** Where the progress goes — the store the loading screen and the cartouche read (`app/storeProgress`). */
  progress: ProgressPort
  /**
   * Say the atlas is open — the store's `opened`, which takes the loading screen down.
   * @returns nothing
   */
  opened: () => void
}

/**
 * A notice the reader closes over a map that is whole: its headline and its detail, in the reader's language — said only
 * while the page is up.
 * @param notices - the board it is shown on
 * @param options - the translator, and how to know the app is gone
 * @returns the call: the headline's and the detail's keys, and the headline's values
 */
function wholeMapNotice(
  notices: Pick<ReturnType<typeof createNoticeBoard>, 'show'>,
  options: Pick<MapUiOptions, 'translate' | 'isDisposed'>
): (keys: readonly [AtlasMessageKey, AtlasMessageKey], values?: Record<string, string>) => void {
  return ([title, detail], values = {}) => {
    if (options.isDisposed()) return
    notices.show({
      severity: 'degraded',
      title: options.translate(title, values),
      detail: options.translate(detail),
      detailTranslated: true,
    })
  }
}

/**
 * Build the notice board and the error net, and hand back what tells the loading.
 * @param options - where to mount, how to know the app is gone, where the progress and the opening go
 * @returns the interface
 */
export function createMapUi(options: MapUiOptions): MapUi {
  const { progress } = options
  // Until this existed every failure ended in `console.error` and nothing else, so a relief that failed
  // to load showed a blank canvas and no explanation. A console is not a user interface.
  const { translate } = options
  const notices = createNoticeBoard({ host: options.host, dismissLabel: translate('dismiss') })
  // The board above only hears about failures someone thought to catch. This hears the rest: without
  // it an uncaught error leaves a frozen canvas and not one word.
  const errorNet = createErrorNet({
    title: translate('unexpectedError'),
    show: (notice) => {
      if (options.isDisposed()) return
      notices.show(notice)
      progress.end()
    },
  })

  const show = wholeMapNotice(notices, options)

  return {
    progress,
    dismissLoadingScreen(): void {
      options.opened()
    },
    reportAssetFailure(asset: AssetKind, error: unknown): void {
      // The console line always; the notice only while the page is still up.
      console.error(`asset ${asset} failed`, error)
      if (options.isDisposed()) return
      const notice = assetNotice(asset, error, translate)
      notices.show(notice)
      // A blocking failure means there is no map behind the loading screen, so the screen stays and the message
      // lands on it. Taking it down would reveal an empty canvas and call that an improvement.
      if (notice.severity !== 'blocking') return
      progress.end()
    },
    reportStaleMap(year: number): void {
      // The map is whole and works: a notice the reader closes, never one that holds the screen.
      show(['staleMap', 'staleMapDetail'], { year: String(year) })
    },
    reportTileFailure(year: number): void {
      show(['tilesFailed', 'tilesFailedDetail'], { year: String(year) })
    },
    dispose(): void {
      notices.dispose()
      errorNet.dispose()
    },
  }
}
