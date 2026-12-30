import { atlasDisplay } from '@europe-historical-atlas/core/data/atlasDisplay'

import type { TerritoryDraft } from './territoryDraft'
import type { DisplayedTerritory } from '@europe-historical-atlas/core/data/atlasDisplay'

/** The box « Montrer dans l'atlas » as the form shows it (CARTO-588). */
export interface AtlasBox {
  /** Whether it is ticked: the author's choice once made, the rule's answer before. */
  shown: boolean
}

/** The id the form's territory is read under while it has none of its own in the year — a new territory. */
const DRAFT_ID = '\u0000draft'

/**
 * The box of the territory in the form, read **with the suzerain and the rank the form holds now** — so choosing another
 * suzerain shows or hides the box, and moves its default, before anything is saved.
 * @param draft - the form's values: its suzerain, its rank, and the box as the author left it
 * @param editing - the id of the territory edited, or `null` when creating one
 * @param territories - the year's territories
 * @returns the box, or `null` for a sovereign: always shown, it has none
 */
export function atlasBoxOf(
  draft: Pick<TerritoryDraft, 'suzerain' | 'rank' | 'showInAtlas'>,
  editing: string | null,
  territories: readonly DisplayedTerritory[]
): AtlasBox | null {
  const id = editing ?? DRAFT_ID
  const display = atlasDisplay([
    ...territories.filter((territory) => territory.id !== id),
    {
      id,
      suzerain: draft.suzerain,
      rank: draft.rank,
      ...(draft.showInAtlas === null ? {} : { showInAtlas: draft.showInAtlas }),
    },
  ])
  return display.hasBox(id) ? { shown: display.isShown(id) } : null
}
