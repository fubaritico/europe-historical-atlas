import en from './en.json'
import fr from './fr.json'

import type { Catalogue } from '@europe-historical-atlas/core/i18n/catalogue'

/**
 * A message of {@link SITE_NETWORKS_MESSAGES}.
 *
 * Its messages, none taking a value:
 * - `social` — The networks' group, a list named for a screen reader.
 * - `facebook`, `x`, `instagram` — The three round buttons' names.
 */
export type SiteNetworksMessageKey = keyof typeof en

/** {@link SiteNetworksMessageKey}, in French and English. */
export const SITE_NETWORKS_MESSAGES: Catalogue<SiteNetworksMessageKey> = { fr, en }
