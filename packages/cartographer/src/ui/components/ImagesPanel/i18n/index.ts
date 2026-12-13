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
 * - `settings` — The accessible name and title of a row's gear, which opens the image's envelope and transformation (`name`).
 * - `settingsOff` — The gear's title while nothing is set yet and it is off.
 * - `lock`, `unlock` — The accessible name and title of an image's lock, which a click on the map goes through (`name`, CARTO-708).
 * - `setAside` — The name's title on the hidden original of a merge, which selects nothing (`name`).
 */
export type ImagesPanelMessageKey = keyof typeof en

/**
 * {@link ImagesPanelMessageKey}, in French and English.
 *
 * One JSON per language, both bundled with the code (`plan.md`, P8); the type above makes a key missing from
 * `fr.json` a compile error.
 */
export const IMAGES_PANEL_MESSAGES: Catalogue<ImagesPanelMessageKey> = { fr, en }
