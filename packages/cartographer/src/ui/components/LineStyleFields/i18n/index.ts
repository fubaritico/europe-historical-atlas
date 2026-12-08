import en from './en.json'
import fr from './fr.json'

import type { Catalogue } from '@europe-historical-atlas/core/i18n/catalogue'

/**
 * A message of {@link LINE_STYLE_MESSAGES}. The patterns' and the weights' names are the shared border vocabulary
 * (`borderMessages`).
 *
 * Its messages, and the values they take:
 * - `patterns` — The label of the pattern's list, « Style » (the dev's mockup, 2026-12-08).
 * - `colour` — The label of the ink's field (CARTO-665).
 * - `weights` — The label of the weight's list (CARTO-665).
 * - `opacity` — The label of the opacity's row (2026-12-08).
 * - `opacityValue` — The accessible name of the opacity's number field.
 * - `auto` — What the opacity's field shows when the rule's is in force.
 * - `opacityUnreadable` — Said when the number holds what is not one: nothing is laid.
 * - `opacityClamped` — Said when a typed opacity falls outside 0–100: `{typed}` and the `{kept}` value laid.
 * - `actions` — The label of the row holding copy and paste.
 * - `reach` — The label of the row choosing where the atlas lays the dressing (2026-12-08).
 * - `reachAll` — At every level of detail.
 * - `reachClose` — Close up only, from the second level on.
 * - `copy` — The button that keeps the style in force, to paste it elsewhere (the dev, 2026-12-07).
 * - `paste` — The button that lays the style kept.
 * - `nothingToPaste` — Why `paste` is greyed: no style was copied yet.
 */
export type LineStyleMessageKey = keyof typeof en

/** {@link LineStyleMessageKey}, in French and English — one JSON per language, both bundled (`plan.md`, P8). */
export const LINE_STYLE_MESSAGES: Catalogue<LineStyleMessageKey> = { fr, en }
