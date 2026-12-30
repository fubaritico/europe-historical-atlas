import en from './en.json'
import fr from './fr.json'

import type { Catalogue } from '@europe-historical-atlas/core/i18n/catalogue'

/**
 * A message of {@link IMPORT_TERRITORIES_MESSAGES} (CARTO-736). « Annuler » is the shared actions'.
 *
 * Its messages:
 * - `title` — The dialogue's title and accessible name.
 * - `text` — What the list is and what ticking does, every time it opens.
 * - `noLinks` — Said when the CMS holds no link for the map's year (500, 2026-12-16): the list is flat.
 * - `search`, `nothingFound` — The search field, and what it says when nothing answers.
 * - `inMap`, `contested` — The marks of a row: the map has it already; the sources put it under two suzerains,
 *   `{readings}` their names.
 * - `unlisted` — A suzerain of those two the export does not list: shown by its number `{id}`.
 * - `count`, `import` — How many are ticked, and the button.
 * - `step` — How the history names the import.
 * - `done`, `nameTaken`, `homageTooDeep`, `sovereign` — What the status bar says after it.
 */
export type ImportTerritoriesMessageKey = keyof typeof en

/** {@link ImportTerritoriesMessageKey}, in French and English, both bundled with the code (`plan.md`, P8). */
export const IMPORT_TERRITORIES_MESSAGES: Catalogue<ImportTerritoriesMessageKey> = { fr, en }
