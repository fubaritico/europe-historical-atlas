import en from './en.json'
import fr from './fr.json'

import type { Catalogue } from '@europe-historical-atlas/core/i18n/catalogue'

/**
 * A message of {@link LINE_STYLE_MESSAGES}. The patterns' and the weights' names are the shared border vocabulary
 * (`borderMessages`).
 *
 * Its messages, and the values they take:
 * - `patterns` — The accessible name of the row of patterns.
 * - `colour` — The label of the ink's field (CARTO-665).
 * - `weights` — The accessible name of the row of weights (CARTO-665).
 * - `copy` — The button that keeps the style in force, to paste it elsewhere (the dev, 2026-12-07).
 * - `paste` — The button that lays the style kept.
 * - `nothingToPaste` — Why `paste` is greyed: no style was copied yet.
 */
export type LineStyleMessageKey = keyof typeof en

/** {@link LineStyleMessageKey}, in French and English — one JSON per language, both bundled (`plan.md`, P8). */
export const LINE_STYLE_MESSAGES: Catalogue<LineStyleMessageKey> = { fr, en }
