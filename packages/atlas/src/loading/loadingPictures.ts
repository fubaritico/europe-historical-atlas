import { readInterstitialPictures } from '@europe-historical-atlas/core/data/interstitial'

import type { InterstitialPicture } from '@europe-historical-atlas/core/data/interstitial'

/**
 * Read the loading screen's pictures the page drew before the atlas's script arrived (`bake/loadingShell.tsx`, ATLAS-523)
 * — the first already asked for. **None when the page holds none or none it can read** (the dev, 2026-12-03): said in
 * the console, and the screen shows its backdrop, a darker moiré parchment, where the pictures would be — the map is
 * not held back by a decoration.
 * @param element - the page's element that holds them
 * @returns the pictures, in the order they are shown
 */
export function readPagePictures(element: Element | null): InterstitialPicture[] {
  try {
    const text = element?.textContent
    if (text === null || text === undefined) throw new Error('the page holds no pictures')
    return readInterstitialPictures(JSON.parse(text))
  } catch (error) {
    console.warn(
      "[atlas] the loading screen's pictures could not be read; its backdrop shows instead",
      error
    )
    return []
  }
}
