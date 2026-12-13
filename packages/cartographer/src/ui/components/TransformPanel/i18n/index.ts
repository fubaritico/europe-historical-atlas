import en from './en.json'
import fr from './fr.json'

import type { Catalogue } from '@europe-historical-atlas/core/i18n/catalogue'

/**
 * A message of {@link TRANSFORM_PANEL_MESSAGES}. `name` is an image's file name.
 *
 * Its messages, and the values they take:
 * - `title` — The panel's title.
 * - `noImage` — What the panel says with no image selected.
 * - `classic`, `width`, `height`, `rotation`, `px`, `degree` — The classic block's heading, its three fields and their units.
 * - `progressive`, `stretch`, `start` — The progressive stretch block's heading and its two sliders.
 * - `sizeStep`, `turnStep`, `stretchStep` — How the history names the three gestures (`name`).
 */
export type TransformPanelMessageKey = keyof typeof en

/**
 * {@link TransformPanelMessageKey}, in French and English.
 *
 * One JSON per language, both bundled with the code; the type above makes a key missing from `fr.json` a compile error.
 */
export const TRANSFORM_PANEL_MESSAGES: Catalogue<TransformPanelMessageKey> = { fr, en }
