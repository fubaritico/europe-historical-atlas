import en from './en.json'
import fr from './fr.json'

import type { Catalogue } from '@europe-historical-atlas/core/i18n/catalogue'

/**
 * A message of {@link SYNC_MAP_MESSAGES} (CARTO-842). A field's name and a value are worded by the one-polity dialogue's
 * catalogue, `SYNC_POLITY_MESSAGES`.
 *
 * - `forAll`, `allMap`, `allCms`, `allNone` — the side picked for every polity of a field.
 * - `polity` — a box, for a screen reader: `name` the polity's, `side` what the box takes.
 * - `tieSuzerain`, `drawSuzerain` — a suzerain the other side cannot name yet; `value` its name.
 * - `picked`, `progress`, `refusals`, `refusal`, `mapRefused` — how many values are picked, how far the writing is, and
 *   what was refused, polity by polity with its `reason`.
 * - `step` — the history's name of the gesture.
 */
export type SyncMapMessageKey = keyof typeof en

/** {@link SyncMapMessageKey}, in French and English. */
export const SYNC_MAP_MESSAGES: Catalogue<SyncMapMessageKey> = { fr, en }
