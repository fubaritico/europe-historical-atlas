/**
 * The name a map writes for a drawn country, in the reader's language (CMS-495, ATLAS-448) — read from the
 * contribution, where names are entered, never from the map's own file. A drawn country is tied to a territory of the
 * CMS by its Wikidata id, else by the territory's number (`territoryMatch`); the territory bears its French name and
 * its names in the other languages.
 *
 * The dev's rule, 2026-11-22: *"what is available by default, but everything will have to be translated — there can
 * be no missing name"*. So a name is always written — the territory's in the reader's language, else in the first
 * language of the fallback that has one (English, then French: the dev, 2026-12-04), else the map's own — and **where
 * it comes from is said**, for a control to list everything still to translate. The territory's name opens with a
 * capital on the map, whatever its case in the base (« royaume de Hongrie » → « Royaume de Hongrie »).
 */

import { capitalised, formIn, nameIn } from './periodName'
import { sameTerritory } from './territoryMatch'

import type { ContentTerritory } from './contentFormat'
import type { NameForm, NameLanguage } from './periodName'
import type { YearPolity } from './yearFormat'

/** Where a written name comes from, best first. */
export type NameOrigin =
  /** The territory's name in the reader's language: nothing to do. */
  | 'territory'
  /** The territory's name in a language of the fallback, for want of one in the reader's: to translate. */
  | 'territory-fallback'
  /** The map's own name: the country is tied to no territory of the CMS. */
  | 'map'

/** A country's formal name as a map writes it, and where it comes from. */
export interface PolityNaming {
  /** The name. */
  readonly name: string
  /** Where it comes from. */
  readonly origin: NameOrigin
}

/** What a drawn country is named from: its ids, and the names its map bears. */
export type NamedPolity = Pick<YearPolity, 'id' | 'name' | 'nameEn' | 'wikidata' | 'territory'>

/**
 * The territory of the CMS a drawn country is.
 * @param polity - the country, its Wikidata id and its territory's number
 * @param territories - every territory of the export
 * @returns the territory, or `null` when none is the same
 */
export function territoryOf(
  polity: Pick<YearPolity, 'wikidata' | 'territory'>,
  territories: readonly ContentTerritory[]
): ContentTerritory | null {
  const ids =
    polity.territory === undefined
      ? { wikidata: polity.wikidata }
      : { wikidata: polity.wikidata, territory: polity.territory }
  return (
    territories.find((territory) =>
      sameTerritory(ids, { wikidata: territory.wikidata, territory: territory.id })
    ) ?? null
  )
}

/**
 * A territory's names, every language: its French name is the register's own, the others are contributed beside it.
 * @param territory - the territory
 * @returns its table of correspondence, French first
 */
export function territoryForms(territory: Pick<ContentTerritory, 'name' | 'names'>): NameForm[] {
  return [{ language: 'fr', form: territory.name }, ...(territory.names ?? [])]
}

/**
 * The map's own name for a country: its English one to an English reader when its author gave one (CARTO-843), else the
 * one every country has.
 * @param polity - the country
 * @param language - the reader's language
 * @returns the name
 */
function mapName(polity: Pick<YearPolity, 'name' | 'nameEn'>, language: NameLanguage): string {
  return language === 'en' ? (polity.nameEn ?? polity.name) : polity.name
}

/**
 * The formal name a map writes for a drawn country, and where it comes from.
 * @param polity - the country
 * @param territories - every territory of the export
 * @param language - the reader's language
 * @returns the name — always one — and its origin
 */
export function polityNaming(
  polity: NamedPolity,
  territories: readonly ContentTerritory[],
  language: NameLanguage
): PolityNaming {
  const territory = territoryOf(polity, territories)
  const named = territory === null ? null : nameIn(territoryForms(territory), language)
  if (named === null) return { name: mapName(polity, language), origin: 'map' }
  return {
    name: capitalised(named.form, named.language),
    origin: named.language === language ? 'territory' : 'territory-fallback',
  }
}

/** The short names a country's author entered, one a language. */
type ShortNames = Pick<YearPolity, 'shortName' | 'shortNameEn'>

/**
 * The short name entered in the language a country's name is written in — **never the other one beside it**: an English
 * map writes no French short name next to an English name (CARTO-840, the dev's trial on Périgord).
 * @param polity - the country's short names
 * @param language - the language of the name written
 * @returns the short name, or `undefined` when none was entered in that language
 */
function shortNameIn(polity: ShortNames, language: NameLanguage): string | undefined {
  if (language === 'en') return polity.shortNameEn
  return language === 'fr' ? polity.shortName : undefined
}

/**
 * A country with the one short name the map writes.
 * @param polity - the country, without its short names
 * @param short - the short name, or nothing when there is none
 * @returns the country, its `shortName` absent when there is none
 */
function withShortName<P extends object>(
  polity: P,
  short: string | null | undefined
): P & Pick<YearPolity, 'shortName'> {
  return typeof short === 'string' ? { ...polity, shortName: short } : polity
}

/**
 * A map's countries as a reader is shown them: each one's formal name the contribution's in their language
 * ({@link polityNaming}), and beside it **the short name entered in the language of that name**, the map's before the
 * CMS's — none entered, the map writes the name without its title (`shortName.shortNameOf`). A country tied to no
 * territory keeps the map's own name: its English one for an English reader, the English short name beside it; with none,
 * the name there is, whose language nothing says — its short name is then the reader's, else the one there is.
 * @param polities - the map's countries
 * @param territories - every territory of the export
 * @param language - the reader's language
 * @returns the countries, renamed: one name in `name`, one short name in `shortName` — the other fields as they were
 */
export function politiesInLanguage<P extends NamedPolity & ShortNames>(
  polities: readonly P[],
  territories: readonly ContentTerritory[],
  language: NameLanguage
): P[] {
  return polities.map((polity) => {
    const { nameEn, shortName: french, shortNameEn: english, ...rest } = polity
    const territory = territoryOf(polity, territories)
    const named = territory === null ? null : nameIn(territoryForms(territory), language)
    if (territory === null || named === null) {
      if (language === 'en' && nameEn !== undefined)
        return withShortName({ ...rest, name: nameEn }, english) as P
      return withShortName(rest, shortNameIn(polity, language) ?? french ?? english) as P
    }
    return withShortName(
      { ...rest, name: capitalised(named.form, named.language) },
      shortNameIn(polity, named.language) ?? formIn(territory.shortNames ?? [], named.language)
    ) as P
  })
}

/** A country whose name a reader does not get from the contribution in their language. */
export interface NameToFill {
  /** The country's id on its map. */
  readonly id: string
  /** The name written for want of better. */
  readonly written: string
  /** Why: no territory of the CMS is tied to it, or its territory has no name in the language. */
  readonly origin: Exclude<NameOrigin, 'territory'>
}

/**
 * The control of a map's names in a language (the dev, 2026-11-22: *"there can be no missing name"*): every country
 * the contribution does not name in that language, in the map's order.
 * @param polities - the map's countries
 * @param territories - every territory of the export
 * @param language - the language controlled
 * @returns the countries still to tie to a territory or to translate — empty when the map is wholly named
 */
export function namesToFill(
  polities: readonly NamedPolity[],
  territories: readonly ContentTerritory[],
  language: NameLanguage
): NameToFill[] {
  return polities.flatMap((polity): NameToFill[] => {
    const { name, origin } = polityNaming(polity, territories, language)
    return origin === 'territory' ? [] : [{ id: polity.id, written: name, origin }]
  })
}
