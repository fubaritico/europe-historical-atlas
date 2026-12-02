import en from './en.json'
import fr from './fr.json'

import type { Catalogue } from '@europe-historical-atlas/core/i18n/catalogue'

/**
 * A message of {@link SITE_MESSAGES}.
 *
 * Its messages, none taking a value:
 * - `atlasTitle`, `sourcesTitle`, `aboutTitle` — each page's title, its heading and its tab's name.
 * - `atlasTab`, `sourcesTab`, `aboutTab` — each page's name in the browser's tab.
 * - `openAtlas` — the link from the Atlas page to the map (plate 16's « Ouvrir l'atlas »).
 * - `errorTitle`, `errorBody` — what a page that failed to render says in its place.
 */
export type SiteMessageKey = keyof typeof en

/** {@link SiteMessageKey}, in French and English. */
export const SITE_MESSAGES: Catalogue<SiteMessageKey> = { fr, en }
