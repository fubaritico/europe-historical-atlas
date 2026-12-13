import en from './en.json'
import fr from './fr.json'

import type { Catalogue } from '@europe-historical-atlas/core/i18n/catalogue'

/**
 * A message of {@link EDITOR_MESSAGES}: the two top bars and the shell. Their commands — open, save, undo,
 * redo, close — are the shared actions'; this holds what is said around them.
 *
 * Its messages, and the values they take:
 * - `nothingToUndo`, `nothingToRedo` — Why undo or redo is unavailable.
 * - `undoHint`, `redoHint` — The tooltip of undo and redo; `label` is the button's name, `keys` its shortcut.
 * - `imagesMode`, `mapMode` — The two switches of the document bar: edit the reference images, edit the map (CARTO-697).
 * - `checkYear` — Check the year (`s10`): the map against the CMS (CARTO-568), the first check built.
 * - `checkOnline` — Why the check is unavailable online: the chrome reads no CMS there.
 * - `menuBar` — The menu bar's accessible name (CARTO-345).
 * - `placeholder` — The shell's placeholders, where a zone is not given; `zone` is `appBar`, `docBar`,
 *   `tools` or `panels`.
 * - `signOut`, `signedInAs`, `sessionExpired` — The session (CARTO-535): the button, who is signed in (`email`), and the
 *   expired session's dialogue's name.
 */
export type EditorMessageKey = keyof typeof en

/**
 * {@link EditorMessageKey}, in French and English.
 *
 * One JSON per language, both bundled with the code (`plan.md`, P8: a sentence that says the network
 * failed must not depend on the network); the type above makes a key missing from `fr.json` a compile error.
 */
export const EDITOR_MESSAGES: Catalogue<EditorMessageKey> = { fr, en }
