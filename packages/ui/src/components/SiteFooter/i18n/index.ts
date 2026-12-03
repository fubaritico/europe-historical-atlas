import en from './en.json'
import fr from './fr.json'

import type { Catalogue } from '@europe-historical-atlas/core/i18n/catalogue'

/**
 * A message of {@link SITE_FOOTER_MESSAGES}.
 *
 * Its messages, none taking a value:
 * - `pages` — The list of the foot's links, named for a screen reader.
 * - `sources`, `about`, `legal` — The pages the foot leads to, in small letters (lot B, plate 16; the legal notice
 *   since 2026-12-03).
 * - `licence`, `licenceName`, `licenceUrl` — The licence of the maps' outlines, the dev's call of 2026-12-03 (CC BY-SA
 *   4.0, as the `LICENSE` file says): the words before it, its name, and its deed in the reader's language.
 * - `reserved` — Everything else is the dev's: the texts and the software.
 */
export type SiteFooterMessageKey = keyof typeof en

/** {@link SiteFooterMessageKey}, in French and English. */
export const SITE_FOOTER_MESSAGES: Catalogue<SiteFooterMessageKey> = { fr, en }
