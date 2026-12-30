import en from './en.json'
import fr from './fr.json'

import type { Catalogue } from '@europe-historical-atlas/core/i18n/catalogue'

/**
 * A message of {@link TERRITORIES_PANEL_MESSAGES}. Its commands — new, delete, cancel, close — are the shared
 * actions'. `name` is always a territory's name, verbatim.
 *
 * Its messages, and the values they take:
 * - `title` — The panel's title.
 * - `actionsLabel` — The accessible name of the action bar at the panel's foot.
 * - `deleteNeedsTerritory` — The trash's tooltip while nothing is selected.
 * - `deleteQuestion` — The confirmation's question (`s07`): what goes is listed, what does not exist is not
 *   mentioned. `what` is `none`, `rings`, `vassals` or `both`; `rings` and `vassals` are counts.
 * - `deleteResult` — The result zone's line once deleted; `rings` and `vassals` are counts.
 * - `createStep`, `editStep`, `deleteStep` — The history's names for a creation, a change of properties and
 *   a deletion.
 * - `deleteGone` — The territory was gone by the time the author confirmed — an undo in between.
 * - `deleteSeveralQuestion`, `deleteSeveralResult`, `deleteSeveralStep`, `deleteSeveralGone` — The same four for a
 *   choice of several (CARTO-769, `s26`): `count` how many, `names` their names joined, `rings` and `vassals` counts —
 *   the vassals left sovereign, not those deleted with their suzerain. `deleteSeveralGone` is said in the error dialogue
 *   (the dev, 2026-12-21): why nothing was deleted, and what to do.
 * - `dropStep`, `dropped`, `dropRefused`, `dropInPlace` — A row dragged onto another (CARTO-457): the history's name,
 *   the result, the refusal between non-siblings, nothing to move; `beside` is the other territory's name, `side`
 *   `front` or `back`.
 */
export type TerritoriesPanelMessageKey = keyof typeof en

/**
 * {@link TerritoriesPanelMessageKey}, in French and English.
 *
 * One JSON per language, both bundled with the code (`plan.md`, P8: a sentence that says the network
 * failed must not depend on the network); the type above makes a key missing from `fr.json` a compile error.
 */
export const TERRITORIES_PANEL_MESSAGES: Catalogue<TerritoriesPanelMessageKey> = { fr, en }
