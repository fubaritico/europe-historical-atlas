import en from './en.json'
import fr from './fr.json'

import type { Catalogue } from '@europe-historical-atlas/core/i18n/catalogue'

/**
 * A message of {@link SITE_FOOTER_MESSAGES}.
 *
 * Its messages, none taking a value:
 * - `pages` — The list of the foot's links, named for a screen reader.
 * - `sources`, `about` — The two pages the foot leads to, in small letters (lot B, plate 16).
 */
export type SiteFooterMessageKey = keyof typeof en

/** {@link SiteFooterMessageKey}, in French and English. */
export const SITE_FOOTER_MESSAGES: Catalogue<SiteFooterMessageKey> = { fr, en }
