/**
 * The title a territory's banner writes over a name that has none (ATLAS-815, the dev, 2026-12-28: « là, on a la place
 * pour dire exactement ce que c'est »): « Province de » over « Lyonnaise », « Tribu des » over « Marcomans » — read
 * from **the rank the map gives it**, never entered: one territory is a tribe in 200 and a kingdom in 500 (the Gepids).
 *
 * **Only where the grammar is sure**: the ranks of the maps before feudalism — the provinces, the kingdoms, the
 * peoples — and, among the peoples, the names known for a people's or a land's. Any other name stays as it is written.
 */

import { englishTitle } from './rankTitleEn'
import { frenchTitle } from './rankTitleFr'
import { untitledName } from './shortName'
import {
  CONFEDERATION_RANK,
  PEOPLE_RANK,
  TRIBE_4_RANK,
  TRIBE_OUTLINED_RANK,
  TRIBE_RANK,
} from './tribes'

import type { TitledKind } from './titledKind'
import type { Locale } from '../i18n/locale'

/**
 * The maps whose banners write these titles — **those whose every title was read, one by one, in both languages** (the
 * dev, 2026-12-28: 200 and 500, then 800). On another map a rank may be a stand-in — the Papal States are a « kingdom » in 1400,
 * and are the pope's — so a year enters this list once its titles are read, never before.
 */
const TITLED_YEARS: ReadonlySet<number> = new Set([200, 500, 800])

/**
 * Whether a year's banners write the titles.
 * @param year - the year of the map shown
 * @returns `true` for a map whose titles were read one by one
 */
export function writesRankTitles(year: number): boolean {
  return TITLED_YEARS.has(year)
}

/** The ranks a title is written for: the tribes' three looks are one word to a reader. */
const KIND_OF_RANK: ReadonlyMap<string, TitledKind> = new Map([
  ['province', 'province'],
  ['kingdom', 'kingdom'],
  [CONFEDERATION_RANK, 'confederation'],
  [TRIBE_RANK, 'tribe'],
  [TRIBE_OUTLINED_RANK, 'tribe'],
  [TRIBE_4_RANK, 'tribe'],
  [PEOPLE_RANK, 'people'],
])

/** Each language's titles. */
const TITLES: Readonly<Record<Locale, (name: string, kind: TitledKind) => string | null>> = {
  en: englishTitle,
  fr: frenchTitle,
}

/**
 * The title to write over a territory's name.
 * @param name - its formal name, in the language
 * @param rank - its rank on the map shown, as the year's file writes it
 * @param language - the language of the name
 * @returns the title with its « de » or « of », ready to stand over the name; `null` when the name says what it is
 *   already, for a rank no title is written for, and for a people whose grammar is not sure
 */
export function rankTitle(name: string, rank: string | null, language: Locale): string | null {
  const kind = rank === null ? undefined : KIND_OF_RANK.get(rank)
  if (kind === undefined || untitledName(name) !== name) return null
  return TITLES[language](name, kind)
}
