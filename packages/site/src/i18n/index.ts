import en from './en.json'
import fr from './fr.json'

import type { Catalogue } from '@europe-historical-atlas/core/i18n/catalogue'

/**
 * A message of {@link SITE_MESSAGES}.
 *
 * Its messages, none taking a value:
 * - `atlasTitle`, `sourcesTitle`, `aboutTitle` — each page's title, its heading and its tab's name.
 * - `atlasTab`, `sourcesTab`, `aboutTab` — each page's name in the browser's tab.
 * - `openAtlas` — the link from the Atlas page to the map (plate 16's « Ouvrir l'atlas »).
 * - `atlasLettering` — the Atlas page's title as it is drawn, its « A » written « λ » (lot B, plate 16).
 * - `atlasLead` — the italic paragraph under the Atlas page's title.
 * - `atlasImageAlt` — what the still of the map shows, for a reader who cannot see it.
 * - `howItIsMade` — the light button-link from the Atlas page to the About page.
 * - `seenTitle`, `legendTitle`, `unseenTitle` — the Atlas page's three section headings.
 * - `seenBody` — the first paragraph of « Ce que l'on voit ».
 * - `seenKeysBefore`, `keyEscape`, `seenKeysMiddle`, `keyHelp`, `seenKeysAfter` — its second paragraph, cut around its
 *   two keyboard keys (each a `<kbd>`): the catalogue takes no markup, so the sentence is its pieces, in its order.
 * - `legendSwordsTerm`, `legendSwordsLine`, `legendCrossTerm`, `legendCrossLine`, `legendRingsTerm`,
 *   `legendRingsLine`, `legendHouseTerm`, `legendHouseLine` — the legend's four signs, a term and a line each.
 * - `unseenBody`, `unseenLink` — « Ce que l'on ne voit pas encore », and the words of its link to the Sources page.
 * - `errorTitle`, `errorBody` — what a page that failed to render says in its place.
 */
export type SiteMessageKey = keyof typeof en

/** {@link SiteMessageKey}, in French and English. */
export const SITE_MESSAGES: Catalogue<SiteMessageKey> = { fr, en }
