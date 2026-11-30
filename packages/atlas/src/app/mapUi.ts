/**
 * The only DOM the app owns besides the canvas: a splash, a progress bar, and somewhere to say a load
 * failed.
 *
 * The three are built together because a failure has to reach exactly one of them and the choice is not
 * free: a blocking failure means there is no map behind the splash, so the splash stays up and the
 * message lands on it, while a degraded one is told over a map that works. Holding them apart is how a
 * caller ends up deciding that per catch block.
 */

import { createErrorNet } from '../ui/errorNet'
import { createNoticeBoard } from '../ui/notice'
import { createProgressOverlay } from '../ui/progressOverlay'
import { createSplash } from '../ui/splash'

import { assetNotice } from './assetMessages'
import { PARCHMENT } from './viewport'

import type { AtlasMessageKey } from '../i18n'
import type { ProgressOverlay, ProgressPort } from '../ui/progressOverlay'
import type { AssetKind } from '@europe-historical-atlas/core/data/assetError'
import type { Translate } from '@europe-historical-atlas/core/i18n/catalogue'

/** The map's surrounding interface. */
export interface MapUi {
  /**
   * The progress, driven by whatever is computing: told on the splash's panel while the splash is up, on
   * {@link MapUiOptions.afterSplash} once it is gone — a map made after the first.
   */
  readonly progress: ProgressOverlay
  /**
   * Take the splash down. Safe to call twice.
   * @returns nothing
   */
  dismissSplash: () => void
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
  /**
   * Where the progress goes once the splash is gone — the store the interface's loading bar reads (the dev, 2026-11-28:
   * a bar like the loading screen's, in React).
   */
  afterSplash: ProgressPort
}

/**
 * Build the splash, the progress panel and the notice board, and mount them.
 * @param options - where to mount, and how to know the app is gone
 * @returns the interface
 */
export function createMapUi(options: MapUiOptions): MapUi {
  const panel = createProgressOverlay({ host: options.host })
  let splashUp = true
  const progress = routedProgress(panel, () => (splashUp ? panel : options.afterSplash))
  // Mounted before a single byte is fetched, and taken down the moment there is a map underneath it.
  // The relief and the mask are three megabytes each; without this the reader gets a blank page for as
  // long as that takes, which reads as broken rather than as loading.
  const splash = createSplash({ host: options.host, background: PARCHMENT })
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

  return {
    progress,
    dismissSplash(): void {
      splash.dismiss()
      panel.end()
      splashUp = false
    },
    reportAssetFailure(asset: AssetKind, error: unknown): void {
      // The console line always; the notice only while the page is still up.
      console.error(`asset ${asset} failed`, error)
      if (options.isDisposed()) return
      const notice = assetNotice(asset, error, translate)
      notices.show(notice)
      // A blocking failure means there is no map behind the splash, so the splash stays and the message
      // lands on it. Dismissing it would reveal an empty canvas and call that an improvement.
      if (notice.severity !== 'blocking') return
      progress.end()
    },
    dispose(): void {
      progress.dispose()
      splash.dispose() // a load abandoned mid-flight must not leave the silhouette over a dead canvas
      notices.dispose()
      errorNet.dispose()
    },
  }
}

/**
 * One progress for the map's drawing, told where the reader looks: on the splash's panel at startup, in the interface
 * after (`MapUiOptions.afterSplash`).
 * @param panel - the splash's panel, which keeps the element and is the one disposed
 * @param to - where the progress goes now
 * @returns the progress the map drives
 */
function routedProgress(panel: ProgressOverlay, to: () => ProgressPort): ProgressOverlay {
  return {
    element: panel.element,
    begin: (label) => {
      to().begin(label)
    },
    report: (fraction, label) => {
      to().report(fraction, label)
    },
    end: () => {
      to().end()
    },
    dispose: () => {
      panel.dispose()
    },
  }
}
