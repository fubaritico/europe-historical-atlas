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

import { capitalised, nameIn } from './periodName'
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

/** What a drawn country is named from: its ids, and the name its map bears. */
export type NamedPolity = Pick<YearPolity, 'id' | 'name' | 'wikidata' | 'territory'>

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
  if (named === null) return { name: polity.name, origin: 'map' }
  return {
    name: capitalised(named.form, named.language),
    origin: named.language === language ? 'territory' : 'territory-fallback',
  }
}

/** What tells a formal name written in English — « Prince-Bishopric of Trento » — where its territory does not say so. */
const ENGLISH_NAME = ' of '

/**
 * The language a country's name is written in on its map, and so the short name entered beside it: the language of the
 * territory's name it repeats; failing that, English for a name built on « of », else French, the register's own.
 * @param polity - the country
 * @param territory - its territory
 * @returns the language
 */
function languageOnMap(polity: NamedPolity, territory: ContentTerritory): NameLanguage {
  const written = polity.name.toLowerCase()
  const same = territoryForms(territory).find(({ form }) => form.toLowerCase() === written)
  return same?.language ?? (polity.name.includes(ENGLISH_NAME) ? 'en' : 'fr')
}

/**
 * A map's countries as a reader is shown them: each one's formal name the contribution's in their language
 * ({@link polityNaming}). **The short name its author entered is kept when it is in the language written**: a French map
 * read in French writes « Cologne » as entered (CARTO-836 — it was dropped for every country tied to the CMS, and the
 * box « Toujours le nom court » then wrote the full one); read in English, a French short name gives way to the English
 * name without its title (`shortName.shortNameOf`).
 * @param polities - the map's countries
 * @param territories - every territory of the export
 * @param language - the reader's language
 * @returns the countries, renamed — the other fields as they were
 */
export function politiesInLanguage<P extends NamedPolity & { readonly shortName?: string }>(
  polities: readonly P[],
  territories: readonly ContentTerritory[],
  language: NameLanguage
): P[] {
  return polities.map((polity) => {
    const territory = territoryOf(polity, territories)
    const named = territory === null ? null : nameIn(territoryForms(territory), language)
    if (territory === null || named === null) return polity
    const name = capitalised(named.form, named.language)
    if (polity.shortName !== undefined && languageOnMap(polity, territory) === named.language)
      return { ...polity, name }
    const { shortName: _entered, ...rest } = polity
    return { ...rest, name } as P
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
