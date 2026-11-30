import en from './en.json'
import fr from './fr.json'

import type { Catalogue } from '@europe-historical-atlas/core/i18n/catalogue'

/**
 * A message of {@link CENTURY_SELECTOR_MESSAGES}.
 *
 * Its messages, and the values they take:
 * - `label` — The selector's accessible name.
 * - `previous`, `next` — The two arrows' accessible names.
 * - `list` — The list of the centuries' accessible name.
 * - `century` — A century's name; `century` is its number, 11 for the years 1001 to 1100. French writes it in Roman
 *   numerals, each one spelled in the message, so a translator reads every form.
 * - `centuryShort` — Its short name, « XIᵉ », for a narrow list (lot B, plate 23, the phone); `century` as above.
 * - `withMap` — What a screen reader hears of a century that has a map; `century` is its name, `year` its map's year.
 * - `unavailable` — What it hears of a century with no map yet; `century` is its name.
 * - `upcoming` — The words beside a century with no map yet, in the list.
 */
export type CenturySelectorMessageKey = keyof typeof en

/** {@link CenturySelectorMessageKey}, in French and English. */
export const CENTURY_SELECTOR_MESSAGES: Catalogue<CenturySelectorMessageKey> = { fr, en }
