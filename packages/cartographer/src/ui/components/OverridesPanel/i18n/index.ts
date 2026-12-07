import en from './en.json'
import fr from './fr.json'

import type { Catalogue } from '@europe-historical-atlas/core/i18n/catalogue'

/**
 * A message of {@link OVERRIDES_PANEL_MESSAGES}. What each override dresses is worded by the shared border vocabulary (`borderMessages`).
 *
 * Its messages, and the values they take:
 * - `title` — The panel's title, and the list's accessible name.
 * - `empty` — Said in place of the list when nothing is overridden.
 * - `fact` — In place of a style, for an override that states only a fact.
 * - `name` — A row's name (the dev, 2026-12-07: *"surcharge 1, épais"*): `number` its place, `weight` its weight's name.
 * - `numbered` — An override by its place alone — the dialog's title and the buttons' names; `number` its place.
 * - `segments` — In the tooltip, how long a stretch is; `count` its segments.
 * - `details` — The tooltip over a row's name: `what` the stretch's length or the whole border, `style` what it sets.
 * - `colourOf` — The accessible name of a row's colour square; `what` is `numbered`.
 * - `editLabel` — The pencil's accessible name: it opens the row's style in a dialog; `what` is `numbered`.
 * - `deleteLabel` — The bin's accessible name; `what` is `numbered`.
 * - `copyLabel` — The copy button's accessible name: it keeps the row's style; `what` is `numbered`.
 * - `pasteLabel` — The paste button's accessible name: it lays the style kept on the row; `what` is `numbered`.
 * - `nothingToPaste` — Why the paste button is greyed: no style was copied yet.
 * - `clearStep` — The history's name for deleting one; `what` is the row.
 */
export type OverridesPanelMessageKey = keyof typeof en

/**
 * {@link OverridesPanelMessageKey}, in French and English.
 *
 * One JSON per language, both bundled with the code (`plan.md`, P8: a sentence that says the network
 * failed must not depend on the network); the type above makes a key missing from `fr.json` a compile error.
 */
export const OVERRIDES_PANEL_MESSAGES: Catalogue<OverridesPanelMessageKey> = { fr, en }
