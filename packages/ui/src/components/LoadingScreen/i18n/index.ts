import en from './en.json'
import fr from './fr.json'

import type { Catalogue } from '@europe-historical-atlas/core/i18n/catalogue'

/**
 * A message of {@link LOADING_SCREEN_MESSAGES}.
 *
 * Its messages, taking no value:
 * - `screen` — what the screen is, for a screen reader: « Ouverture de l'atlas ».
 * - `title` — the atlas's name in the band, as a screen reader reads it.
 */
export type LoadingScreenMessageKey = keyof typeof en

/** {@link LoadingScreenMessageKey}, in French and English. */
export const LOADING_SCREEN_MESSAGES: Catalogue<LoadingScreenMessageKey> = { fr, en }
