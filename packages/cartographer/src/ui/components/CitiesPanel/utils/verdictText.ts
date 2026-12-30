import { withMapName } from './titleFormat'

import type { CityVerdict } from '../../../../canvas/cityVerdict'
import type { CitiesPanelMessageKey } from '../i18n'
import type { ChainEnd } from '@europe-historical-atlas/core/data/chainEnd'

/** A sentence of the panel, and the territory it names. */
export interface VerdictText {
  /** The message. */
  readonly key: CitiesPanelMessageKey
  /** The territory it names. */
  readonly territory: string
}

/** How a reading of the chain ends, in words. */
export const CHAIN_END_TEXT: Readonly<Record<ChainEnd, CitiesPanelMessageKey>> = {
  sovereign: 'chainSovereign',
  unknown: 'chainUnknown',
  loop: 'chainLoop',
}

/**
 * The sentence of a city whose chain reaches a sovereign, checked at the level below it (2026-11-16): it names the title
 * checked — not drawn, or not the one the city lies in.
 * @param verdict - the verdict
 * @returns the sentence, or `null` when the verdict is not one of those
 */
function levelText(verdict: CityVerdict): VerdictText | null {
  if (verdict.expected === null) return null
  if (verdict.kind === 'toDeclare') return { key: 'toDeclare', territory: verdict.expected }
  if (verdict.kind === 'misplaced') {
    // Said with the city and the territory under it (the dev, 2026-11-16) — over unclaimed ground, that no territory is
    return verdict.onMap === null
      ? { key: 'unclaimed', territory: verdict.expected }
      : { key: 'misplacedLevel', territory: withMapName(verdict.expected, verdict.expectedOnMap) }
  }
  return null
}

/**
 * The sentence a city's verdict is said by in its box. Judged by its chain (CARTO-435), the sentence names the territory
 * the map has under it — the one looked for in the chain; judged by its holder alone, the holder the sources give.
 * @param verdict - the city's verdict
 * @returns the sentence, or `null` while nobody has entered its holder
 */
export function verdictText(verdict: CityVerdict): VerdictText | null {
  if (verdict.kind === 'notEntered') return null
  if (verdict.chain === null && verdict.kind !== 'disputed')
    return { key: verdict.kind, territory: verdict.bySources?.name ?? '' }
  if (verdict.kind === 'disputed') return chainText(verdict)
  return levelText(verdict) ?? chainText(verdict)
}

/**
 * The sentence of a city judged by its chain, naming the territory under it.
 * @param verdict - the verdict
 * @returns the sentence
 */
function chainText(verdict: CityVerdict): VerdictText {
  const { kind, onMap } = verdict
  const territory = onMap?.name ?? ''
  // Said with the territory of its chain (`onMap`) and the one on top it shares the ground with (CARTO-511)
  if (kind === 'disputed') return { key: 'disputed', territory: verdict.disputedWith?.name ?? '' }
  if (kind === 'misplaced')
    return { key: onMap === null ? 'unclaimed' : 'misplacedChain', territory }
  if (kind === 'cannotCompare') return { key: 'cannotCompareMap', territory }
  return { key: kind, territory }
}
