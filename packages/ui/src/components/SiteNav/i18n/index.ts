import en from './en.json'
import fr from './fr.json'

import type { Catalogue } from '@europe-historical-atlas/core/i18n/catalogue'

/**
 * A message of {@link SITE_NAV_MESSAGES}.
 *
 * Its messages, none taking a value:
 * - `label` — The bar's accessible name, a navigation landmark.
 * - `name` — The atlas's name, read in place of the drawn title (its « A » written « λ », lot B).
 * - `atlas`, `sources`, `about` — The three pages of the site.
 * - `social` — The social networks' group.
 * - `facebook`, `x`, `instagram` — The three round buttons' names.
 * - `menu` — The folded bar's Λ, which opens the site's menu.
 * - `close` — The menu's round ×.
 * - `here` — Beside the page the reader is on, in the menu (lot B: « vous êtes ici »).
 * - `follow` — Before the networks, at the foot of the menu.
 */
export type SiteNavMessageKey = keyof typeof en

/** {@link SiteNavMessageKey}, in French and English. */
export const SITE_NAV_MESSAGES: Catalogue<SiteNavMessageKey> = { fr, en }
