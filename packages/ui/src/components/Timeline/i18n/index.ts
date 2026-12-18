import en from './en.json'
import fr from './fr.json'

import type { Catalogue } from '@europe-historical-atlas/core/i18n/catalogue'

/**
 * A message of {@link TIMELINE_MESSAGES}.
 *
 * Its messages, and the values they take:
 * - `label` — The frieze's accessible name; `start` and `end` are the years its ruler spans.
 * - `title` — The word in its header, « Frise ».
 * - `show`, `hide` — The words of the button astride its top edge, which shows or hides it.
 */
export type TimelineMessageKey = keyof typeof en

/** {@link TimelineMessageKey}, in French and English. */
export const TIMELINE_MESSAGES: Catalogue<TimelineMessageKey> = { fr, en }
