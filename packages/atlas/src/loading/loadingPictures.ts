import { readLoadingPage } from '@europe-historical-atlas/core/data/heroes'

import type { LoadingPage } from '@europe-historical-atlas/core/data/heroes'

/**
 * Read what the page left for the loading screen before the atlas's script arrived (`bake/loadingShell.tsx`, ATLAS-523
 * and ATLAS-626): every picture the screen may show, and the first hero the page composed, its fragments already asked
 * for. **No pictures and no hero when the page holds none or none it can read** (the dev, 2026-12-03): said in the
 * console, and the screen shows its backdrop, a darker moiré parchment, where the heroes would be — the map is not held
 * back by a decoration.
 * @param element - the page's element that holds them
 * @returns the pictures and the first hero
 */
export function readPagePictures(element: Element | null): LoadingPage {
  try {
    const text = element?.textContent
    if (text === null || text === undefined) throw new Error('the page holds no pictures')
    return readLoadingPage(JSON.parse(text))
  } catch (error) {
    console.warn(
      "[atlas] the loading screen's pictures could not be read; its backdrop shows instead",
      error
    )
    return { pictures: [], first: null }
  }
}
