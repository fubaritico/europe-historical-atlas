import en from './en.json'
import fr from './fr.json'

import type { Catalogue } from '@europe-historical-atlas/core/i18n/catalogue'

/**
 * A message of {@link ENVELOPE_PANEL_MESSAGES}. `name` is an image's file name.
 *
 * Its messages, and the values they take:
 * - `title` — The panel's title.
 * - `noImage` — What the panel says with no image selected.
 * - `mode`, `modeNone`, `modeArc`, `modeCone` — The mode's label and its three choices.
 * - `curvature` — The curvature's label, for the arc's bend and the cone's curvature alike.
 * - `merge`, `mergeHint`, `reset`, `resetHint` — The two buttons and what each does.
 * - `modeStep`, `curveStep`, `resetStep` — How the history names the three gestures (`name`).
 */
export type EnvelopePanelMessageKey = keyof typeof en

/**
 * {@link EnvelopePanelMessageKey}, in French and English.
 *
 * One JSON per language, both bundled with the code; the type above makes a key missing from `fr.json` a compile error.
 */
export const ENVELOPE_PANEL_MESSAGES: Catalogue<EnvelopePanelMessageKey> = { fr, en }
