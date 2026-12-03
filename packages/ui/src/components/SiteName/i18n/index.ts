import en from './en.json'
import fr from './fr.json'

import type { Catalogue } from '@europe-historical-atlas/core/i18n/catalogue'

/**
 * A message of {@link SITE_NAME_MESSAGES}.
 *
 * Its message, taking no value:
 * - `name` — The atlas's name as a screen reader reads it, in place of the drawn one.
 */
export type SiteNameMessageKey = keyof typeof en

/** {@link SiteNameMessageKey}, in French and English. */
export const SITE_NAME_MESSAGES: Catalogue<SiteNameMessageKey> = { fr, en }
