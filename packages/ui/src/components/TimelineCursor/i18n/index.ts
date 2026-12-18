import en from './en.json'
import fr from './fr.json'

import type { Catalogue } from '@europe-historical-atlas/core/i18n/catalogue'

/**
 * A message of {@link TIMELINE_CURSOR_MESSAGES}.
 *
 * Its messages, and the values they take:
 * - `label` — The cursor's accessible name.
 * - `value` — What a screen reader hears of the cursor's place; `year` is the year of the map shown.
 * - `loading` — The same while that map loads; `year` is the year of the map asked for.
 */
export type TimelineCursorMessageKey = keyof typeof en

/** {@link TimelineCursorMessageKey}, in French and English. */
export const TIMELINE_CURSOR_MESSAGES: Catalogue<TimelineCursorMessageKey> = { fr, en }
