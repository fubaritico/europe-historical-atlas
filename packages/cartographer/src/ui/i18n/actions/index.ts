import en from './en.json'
import fr from './fr.json'

import type { Catalogue } from '@europe-historical-atlas/core/i18n/catalogue'

/**
 * A message of {@link ACTION_MESSAGES}: an action the author can take from more than one place — a bar, a
 * contextual menu, a dialogue, the future menu bar (CARTO-239). **One action, one label**, the dev's
 * objection of 2026-10-21: the same command never reads two ways in two menus.
 *
 * Its messages, and the values they take:
 * - `save` — Write the map to disk.
 * - `open` — Open a map.
 * - `saveAs` — Write the map under another name, and go on as the new map.
 * - `saveCopy` — Write a copy of the map, and stay on it.
 * - `bakeTexture` — Save the map, then have the atlas compute it ahead, so it loads without computing (ATLAS-598).
 * - `openImage` — Lay a plate from the disk over the map, to trace borders from it (CARTO-697).
 * - `importTerritories` — Tick territories of the CMS into the map, their chains of vassalage kept (CARTO-736).
 * - `editImages`, `editMap` — The mode of the reference images and its way back, one menu entry named after where it goes (CARTO-697).
 * - `lockImage`, `unlockImage` — Lock the reference image selected, so a click goes through it, or unlock it (CARTO-708).
 * - `keepAutosaveCopies` — Whether the automatic save also writes `<map>.autosave.<date>` — a choice ticked or not.
 * - `newMap` — Create an empty map of a year, and open it (CARTO-536).
 * - `closeMap` — Close the map, back to the start screen (CARTO-536).
 * - `yes`, `no` — The answers to a question — *Open…*'s « save the current map? ».
 * - `undo` — Undo, with nothing to undo — the bare verb.
 * - `redo` — Redo, with nothing to redo — the bare verb.
 * - `undoStep` — Undo a named step; `step` is the history's name for it.
 * - `redoStep` — Redo a named step; `step` is the history's name for it.
 * - `newTerritory` — Create a territory.
 * - `menuTerritories` — The title of the territories' menu, on the bar at the top (CARTO-795).
 * - `deleteTerritories` — Delete the territories chosen; `count` is how many (`s26`).
 * - `editProperties` — Open the chosen territory's dialogue — the contextual menu's first item (`s07`).
 * - `deleteTerritory` — Delete the chosen territory.
 * - `close` — Close a dialogue or a menu.
 * - `ok` — Accept a dialogue's form — its submit button.
 * - `cancel` — Leave a dialogue without doing what it offered.
 * - `delete` — Confirm a deletion — the dialogue's own button, its subject already named.
 * - `front`, `forward`, `backward`, `back` — The four stacking commands — Illustrator's own names, in each
 *   language's Illustrator.
 * - `menuFile`, `menuEdit` — The menu bar's two menus (CARTO-345).
 * - `copy` — Copy the territory selected, sheet and outline, or the points selected.
 * - `copyTerritory` — Copy a territory whole, sheet and outline — a territory's menu.
 * - `copySheet` — Copy the territory selected's sheet alone.
 * - `paste` — Paste, the clipboard empty.
 * - `pasteTerritories` — Paste the territories copied, each whole, in place.
 * - `selectAll` — Select every point of the territory selected, none selected; `selectAllOf` the same, `name` the territory.
 * - `pastePoints`, `pasteSheet` — Paste onto the territory selected the points, or the sheet, the clipboard holds — short,
 *   no name (the dev, 2026-11-05: « dix fois trop longs »).
 */
export type ActionMessageKey = keyof typeof en

/**
 * {@link ActionMessageKey}, in French and English.
 *
 * One JSON per language, both bundled with the code (`plan.md`, P8: a sentence that says the network
 * failed must not depend on the network); the type above makes a key missing from `fr.json` a compile error.
 */
export const ACTION_MESSAGES: Catalogue<ActionMessageKey> = { fr, en }
