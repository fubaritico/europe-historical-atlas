import { outranks } from '@europe-historical-atlas/core/data/ranks'

import type { TerritoryDraft } from './territoryDraft'
import type { YearTerritory } from '@europe-historical-atlas/core/data/yearFormat'

/**
 * A step of the hierarchical ladder that the ranks contradict: a vassal whose rank scores higher than its suzerain's
 * (CORE-489, the dev, 2026-11-20). **A warning, never a refusal**: the form says it and saves all the same.
 */
export interface RankWarning {
  /** The vassal's name. */
  vassal: string
  /** Its rank, as stored. */
  vassalRank: string
  /** Its suzerain's name. */
  suzerain: string
  /** The suzerain's rank, as stored. */
  suzerainRank: string
}

/** A territory as the check reads it. */
type Ranked = Pick<YearTerritory, 'id' | 'name' | 'rank' | 'suzerain'>

/**
 * The territory's own suzerain, when the territory outranks it.
 * @param draft - the form's values
 * @param territories - the year's territories
 * @returns the step at fault, or none
 */
function aboveWarnings(
  draft: Pick<TerritoryDraft, 'name' | 'rank' | 'suzerain'>,
  territories: readonly Ranked[]
): RankWarning[] {
  const above = territories.find((territory) => territory.id === draft.suzerain)
  if (above === undefined || draft.rank === null || above.rank === null) return []
  if (!outranks(draft.rank, above.rank)) return []
  return [
    { vassal: draft.name, vassalRank: draft.rank, suzerain: above.name, suzerainRank: above.rank },
  ]
}

/**
 * What the ranks contradict about the territory in the form: its own suzerain, when it outranks it, then each of its
 * vassals that outranks it — so lowering a suzerain's rank says it as raising a vassal's does.
 * @param draft - the form's values: the name, the rank and the suzerain chosen
 * @param editing - the id of the territory being edited, `null` for a new one, which has no vassal yet
 * @param territories - the year's territories
 * @returns the steps at fault, the territory's own suzerain first; none when the ranks agree or have no score
 */
export function rankWarnings(
  draft: Pick<TerritoryDraft, 'name' | 'rank' | 'suzerain'>,
  editing: string | null,
  territories: readonly Ranked[]
): RankWarning[] {
  const found = aboveWarnings(draft, territories)
  const rank = draft.rank
  if (editing === null || rank === null) return found
  for (const below of territories) {
    if (below.suzerain !== editing || below.rank === null || !outranks(below.rank, rank)) continue
    found.push({
      vassal: below.name,
      vassalRank: below.rank,
      suzerain: draft.name,
      suzerainRank: rank,
    })
  }
  return found
}
