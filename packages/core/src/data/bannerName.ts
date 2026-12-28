/**
 * What a territory's banner writes and how big it stands (ATLAS-611): its name laid on the panel, on two lines when it
 * is long, and its degree — one of six, by the rank's score (`ranks.RANK_SCORES`, CORE-489).
 */

import { rankScore } from './ranks'
import { untitledName } from './shortName'

/**
 * The six degrees of the banner, by score: 6 an empire, 5 a kingdom, 4 a duchy, 3 a county, 2 a viscounty or a
 * confederation of tribes, 1 the peoples scored one or nought — a tribe, a people, a distant country (the dev,
 * 2026-12-01: « une bannière pour les niveaux 1 et 0 avec juste une petite bille »).
 */
export type BannerDegree = 6 | 5 | 4 | 3 | 2 | 1

/**
 * A rank's degree (the dev, 2026-12-01: five models by the score of the hierarchy, a sixth for the peoples the same day).
 * @param rank - the rank, as a year's file writes it — the vocabulary is open
 * @returns its degree; `null` for a rank that has no score — one the dev has not scored yet, or one outside the list
 */
export function bannerDegreeOf(rank: string): BannerDegree | null {
  const score = rankScore(rank)
  if (score === null) return null
  if (score >= 6) return 6
  if (score === 5 || score === 4 || score === 3 || score === 2) return score
  return 1
}

/** The liaison words a long name is broken after, French and English. */
const LIAISONS = new Set(['de', 'du', 'des', 'of', 'the', 'von', 'di', 'da'])

/** A name laid on the banner's panel. */
export interface BannerLines {
  /** One line, or two, top first. */
  readonly lines: readonly [string] | readonly [string, string]
  /** Whether the first of two lines is a title (« Kingdom of »), written small in capitals. */
  readonly titled: boolean
}

/**
 * Lay a registry name on the panel (the dev, 2026-12-01: two lines when it is long, more than two words). A title the
 * map's rule recognises (`shortName.untitledName`) goes on its own line, the proper name under it; else a name of more
 * than two words breaks after the liaison word nearest its middle, or where the two lines are most even. A hyphenated
 * word is one word.
 * @param formal - the registry's name
 * @returns the lines
 */
export function bannerLines(formal: string): BannerLines {
  const proper = untitledName(formal)
  if (proper !== formal && proper.length > 0) {
    return { lines: [formal.slice(0, -proper.length).trim(), proper], titled: true }
  }
  const words = formal.split(' ').filter((word) => word.length > 0)
  if (words.length <= 2) return { lines: [words.join(' ')], titled: false }
  const middle = formal.length / 2
  let best = 1
  let bestCost = Infinity
  for (let cut = 1; cut < words.length; cut++) {
    const first = words.slice(0, cut).join(' ')
    const liaison = LIAISONS.has((words[cut - 1] ?? '').toLowerCase())
    // A break after a liaison word wins over evenness: « vicomté de » over « Carcassonne », never « vicomté » alone.
    const cost = Math.abs(first.length - middle) - (liaison ? formal.length : 0)
    if (cost < bestCost) {
      bestCost = cost
      best = cut
    }
  }
  return {
    lines: [words.slice(0, best).join(' '), words.slice(best).join(' ')],
    titled: LIAISONS.has((words[best - 1] ?? '').toLowerCase()),
  }
}
