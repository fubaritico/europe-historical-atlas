/**
 * The territories of the CMS whose name resembles a polity's (CARTO-794) — what is shown when **no identifier** ties the
 * two, so the author sees the record that already exists before creating a second one. **It proposes, it never ties**:
 * two records find each other by an identifier (`tiedTerritory`), the author's click gives it (the dev, 2026-12-23).
 *
 * Three measures together, the dev's call of the same day:
 *
 * - **a word weighs by its rarity** among the CMS's own names: « duché », « comté », « de » are everywhere and count for
 *   almost nothing, « Anhalt » decides — wherever it stands in the name, and with no list of titles to keep;
 * - **trigrams** measure how alike two words are: « Thuringe » and « Thüringen » share all but one;
 * - **Levenshtein**, one letter apart, for the short words trigrams break on: « Berg » and « Burg ».
 *
 * Pure: the caller reads the territories, live from the CMS.
 */

import type { ContentTerritory } from './contentFormat'

/** The most territories proposed: a short list to read, the search by typing is under it. */
export const MAX_SIMILAR = 5

/** The least a name must resemble the polity's to be proposed, from 0 to 1 — measured on the maps' tied polities. */
const LEAST_LIKENESS = 0.5

/** The longest word compared letter by letter: longer ones have trigrams enough. */
const SHORT_WORD = 5

/** What one letter of difference leaves of a short word's likeness. */
const ONE_LETTER_APART = 0.7

/** The likeness under which two words are two different words. */
const LEAST_WORD_LIKENESS = 0.5

/** How much of the likeness is the polity's words found in the territory's name; the rest is the reverse. */
const FOUND_SHARE = 0.7

/** What the comparison reads of a territory. */
type NamedTerritory = Pick<ContentTerritory, 'id' | 'name' | 'names'>

/**
 * A name's words, in lower case, without accents, hyphens nor the elided « d' » and « l' ».
 * @param name - the name
 * @returns its words, each once
 */
function wordsOf(name: string): string[] {
  const plain = name.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
  return [...new Set(plain.match(/[\p{L}\p{N}]{2,}/gu) ?? [])]
}

/**
 * A word's pieces of three letters, its beginning marked so that it counts more than its ending.
 * @param word - the word
 * @returns the pieces
 */
function trigramsOf(word: string): Set<string> {
  const marked = `  ${word}`
  return new Set(Array.from({ length: marked.length - 2 }, (_, at) => marked.slice(at, at + 3)))
}

/**
 * Whether two words are one letter apart — one changed, added or missing (a Levenshtein distance of one).
 * @param a - a word
 * @param b - another
 * @returns whether they are
 */
function oneLetterApart(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false
  let start = 0
  while (start < a.length && a[start] === b[start]) start += 1
  return (
    a.slice(start + 1) === b.slice(start + 1) ||
    a.slice(start) === b.slice(start + 1) ||
    a.slice(start + 1) === b.slice(start)
  )
}

/** A word of the CMS's names, prepared once for every comparison. */
interface KnownWord {
  /** Its pieces of three letters. */
  readonly pieces: ReadonlySet<string>
  /** What it says of a name: the rarer among the territories, the more. */
  readonly weight: number
}

/** The CMS's names, prepared once so that a comparison follows the typing. */
export interface TerritoryNames<Territory> {
  /** Each territory with the words of each of its names. */
  readonly entries: readonly { readonly territory: Territory; readonly forms: string[][] }[]
  /** Every word met. */
  readonly words: ReadonlyMap<string, KnownWord>
  /** The weight of a word no territory holds. */
  readonly unknownWeight: number
}

/**
 * Prepare the names of the CMS's territories, in every language they are given in.
 * @param territories - every territory of the CMS
 * @returns the names, for `similarTerritories`
 */
export function territoryNames<Territory extends NamedTerritory>(
  territories: readonly Territory[]
): TerritoryNames<Territory> {
  const entries = territories.map((territory) => ({
    territory,
    forms: [territory.name, ...(territory.names ?? []).map(({ form }) => form)].map(wordsOf),
  }))
  const met = new Map<string, number>()
  for (const { forms } of entries)
    for (const word of new Set(forms.flat())) met.set(word, (met.get(word) ?? 0) + 1)
  const weightOf = (count: number) => Math.log(1 + territories.length / (1 + count))
  return {
    entries,
    words: new Map(
      [...met].map(([word, count]) => [word, { pieces: trigramsOf(word), weight: weightOf(count) }])
    ),
    unknownWeight: weightOf(0),
  }
}

/**
 * How alike two words are.
 * @param a - a word
 * @param pieces - its pieces
 * @param b - another
 * @param others - the other's pieces
 * @returns 1 for the same word, 0 for two different ones
 */
function wordLikeness(
  a: string,
  pieces: ReadonlySet<string>,
  b: string,
  others: ReadonlySet<string>
): number {
  if (a === b) return 1
  if (Math.min(a.length, b.length) <= SHORT_WORD && oneLetterApart(a, b)) return ONE_LETTER_APART
  let shared = 0
  for (const piece of pieces) if (others.has(piece)) shared += 1
  const likeness = (2 * shared) / (pieces.size + others.size)
  return likeness < LEAST_WORD_LIKENESS ? 0 : likeness
}

/** A word of the polity's name: its weight, and the CMS's words it resembles. */
interface WantedWord {
  /** Its weight. */
  readonly weight: number
  /** How much it resembles each word of the CMS, those it does not left out. */
  readonly like: ReadonlyMap<string, number>
}

/**
 * How much a territory's name resembles the polity's, each word weighed by its rarity: mostly the polity's words found
 * in it, then the reverse, so that of two names holding them the one with nothing more comes first.
 * @param wanted - the polity's words
 * @param form - the territory's
 * @param names - the CMS's names
 * @returns from 0 to 1
 */
function likenessOf(
  wanted: readonly WantedWord[],
  form: readonly string[],
  names: TerritoryNames<unknown>
): number {
  let found = 0
  let whole = 0
  for (const { weight, like } of wanted) {
    whole += weight
    found += weight * Math.max(0, ...form.map((word) => like.get(word) ?? 0))
  }
  let covered = 0
  let all = 0
  for (const word of form) {
    const weight = names.words.get(word)?.weight ?? names.unknownWeight
    all += weight
    covered += weight * Math.max(0, ...wanted.map(({ like }) => like.get(word) ?? 0))
  }
  if (whole === 0 || all === 0) return 0
  return FOUND_SHARE * (found / whole) + (1 - FOUND_SHARE) * (covered / all)
}

/**
 * The territories whose name — in any of the CMS's languages — resembles one of a polity's, the closest first.
 * @param polity - the polity's names: the map's, Wikidata's when they are known; a blank one is ignored
 * @param names - the CMS's, `territoryNames`'
 * @returns the territories, {@link MAX_SIMILAR} at most, none when nothing resembles
 */
export function similarTerritories<Territory extends NamedTerritory>(
  polity: readonly string[],
  names: TerritoryNames<Territory>
): Territory[] {
  const wanted = polity.map((name) =>
    wordsOf(name).map((word): WantedWord => {
      const pieces = trigramsOf(word)
      const like = new Map<string, number>()
      for (const [other, known] of names.words) {
        const likeness = wordLikeness(word, pieces, other, known.pieces)
        if (likeness > 0) like.set(other, likeness)
      }
      return { weight: names.words.get(word)?.weight ?? names.unknownWeight, like }
    })
  )
  return names.entries
    .map(({ territory, forms }) => ({
      territory,
      score: Math.max(
        0,
        ...wanted.flatMap((words) => forms.map((form) => likenessOf(words, form, names)))
      ),
    }))
    .filter(({ score }) => score >= LEAST_LIKENESS)
    .sort((a, b) => b.score - a.score || a.territory.id - b.territory.id)
    .slice(0, MAX_SIMILAR)
    .map(({ territory }) => territory)
}
