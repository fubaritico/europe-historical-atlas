import en from './en.json'
import fr from './fr.json'

import type { Catalogue } from '@europe-historical-atlas/core/i18n/catalogue'

/**
 * A message of {@link BAKE_DIALOG_MESSAGES}. Its « Annuler » is the shared action's.
 *
 * Its messages, and the values they take:
 * - `title` — The window's title and accessible name (`year`).
 * - `starting` — While the command starts, before its first step.
 * - `progress` (`index`, `total`, `step`) — The step under way, the one line read aloud as it moves.
 * - `names`, `overlaps`, `bands`, `tiles`, `fills`, `ready` — A step of the generation (`core/pipeline/bakeProgress`).
 * - `failedBeforeStep`, `failedAt` (`step`) — The generation stopped on a fault, before its first step or at one.
 * - `reason` (`reason`) — The command's own words, under the sentence.
 */
export type BakeDialogMessageKey = keyof typeof en

/** {@link BakeDialogMessageKey}, in French and English — one JSON per language, both bundled (`plan.md`, P8). */
export const BAKE_DIALOG_MESSAGES: Catalogue<BakeDialogMessageKey> = { fr, en }
