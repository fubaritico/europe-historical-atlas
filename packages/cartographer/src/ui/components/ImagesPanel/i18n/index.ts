import en from './en.json'
import fr from './fr.json'

import type { Catalogue } from '@europe-historical-atlas/core/i18n/catalogue'

/**
 * A message of {@link IMAGES_PANEL_MESSAGES}. `name` is an image's file name.
 *
 * Its messages, and the values they take:
 * - `title` — The panel's title.
 * - `empty` — What the list says with no image.
 * - `select` — The accessible name of a row's button, which selects the image (`name`).
 * - `opacity` — The accessible name of an image's opacity slider (`name`).
 * - `remove` — The accessible name of the button that takes an image off (`name`).
 * - `removeStep`, `opacityStep` — How the history names those two gestures (`name`).
 * - `warpFor` — The accessible name of the group of an image's envelope controls (`name`).
 * - `warpNone`, `warpArc`, `warpCone` — The envelope styles' buttons.
 * - `bend`, `horizontal`, `vertical` — The arc's three sliders (the last two its distortions); `curvature`, `centre` — the cone's two.
 * - `axisHorizontal`, `axisVertical`, `axisFor`, `styleFor` — The arc's axis buttons and the style buttons, and the names of their groups.
 * - `warpStep`, `warpStyleStep` — How the history names a slider's gesture and a change of style (`name`).
 */
export type ImagesPanelMessageKey = keyof typeof en

/**
 * {@link ImagesPanelMessageKey}, in French and English.
 *
 * One JSON per language, both bundled with the code (`plan.md`, P8); the type above makes a key missing from
 * `fr.json` a compile error.
 */
export const IMAGES_PANEL_MESSAGES: Catalogue<ImagesPanelMessageKey> = { fr, en }
