import type { SiteMessageKey } from '../i18n'
import type { Translate } from '@europe-historical-atlas/core/i18n/catalogue'
import type { LegendEntry, LegendSign } from '@europe-historical-atlas/ui/components/MapLegend'

/** The `<Sign>` of a key `legend<Sign>Term`, distributed over a union of keys. */
type SignOf<Key> = Key extends `legend${infer Sign}Term` ? Sign : never

/** The words' key of a legend's entry: `legend<Sign>Term` and `legend<Sign>Line` in the site's catalogue. */
type LegendWords = SignOf<SiteMessageKey>

/**
 * Every sign the map plants, in the legend's order — the events' icons, then the cities' marks (the dev, 2026-12-03:
 * « base tout sur les icônes »), each with the key of its words.
 */
const ATLAS_SIGNS: readonly { sign: LegendSign; words: LegendWords }[] = [
  { sign: { kind: 'event', icon: 'swords' }, words: 'Swords' },
  { sign: { kind: 'event', icon: 'tower' }, words: 'Siege' },
  { sign: { kind: 'event', icon: 'oriflamme' }, words: 'Conquest' },
  { sign: { kind: 'event', icon: 'crown' }, words: 'Crown' },
  { sign: { kind: 'event', icon: 'tomb' }, words: 'Tomb' },
  { sign: { kind: 'event', icon: 'tiara' }, words: 'Council' },
  { sign: { kind: 'event', icon: 'cathedral' }, words: 'Bishopric' },
  { sign: { kind: 'event', icon: 'pin' }, words: 'Pin' },
  { sign: { kind: 'city', importance: 'capital' }, words: 'Capital' },
  { sign: { kind: 'city', importance: 'large-city' }, words: 'LargeCity' },
  { sign: { kind: 'city', importance: 'city' }, words: 'City' },
]

/**
 * The Atlas page's legend in the reader's language: each sign the map plants, its term and its line.
 * @param t - the site's translator
 * @returns the legend's entries, in order
 */
export function atlasLegend(t: Translate<SiteMessageKey>): readonly LegendEntry[] {
  return ATLAS_SIGNS.map(({ sign, words }) => ({
    sign,
    term: t(`legend${words}Term`),
    line: t(`legend${words}Line`),
  }))
}
