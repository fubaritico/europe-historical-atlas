import en from './en.json'
import fr from './fr.json'

import type { Catalogue } from '@europe-historical-atlas/core/i18n/catalogue'

/**
 * A message of {@link SYNC_TERRITORY_MESSAGES} (CARTO-794), its texts the dev's mockup's.
 *
 * - `field` — a row's name, by `field`; `side` — what a box takes, for a screen reader and at the pointer.
 * - `select`, `empty`, `noColour`, `numbered` — the middle column: nothing picked, no value, no colour, a suzerain with
 *   its Wikidata item.
 * - `tieSuzerain`, `drawSuzerain`, `syncSuzerain` — a suzerain the other side cannot name yet, and the way out.
 * - `nameEnHelp` — why the English name is asked for, for a territory to create (CARTO-843).
 * - `step` — the history's name of the gesture; `offline`, `refused`, `mapRefused` — why it did not go through.
 */
export type SyncTerritoryMessageKey = keyof typeof en

/** {@link SyncTerritoryMessageKey}, in French and English. */
export const SYNC_TERRITORY_MESSAGES: Catalogue<SyncTerritoryMessageKey> = { fr, en }
