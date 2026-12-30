import en from './en.json'
import fr from './fr.json'

import type { Catalogue } from '@europe-historical-atlas/core/i18n/catalogue'

/**
 * A message of {@link CITIES_PANEL_MESSAGES}.
 *
 * Its messages, and the values they take:
 * - `title` — The panel's title.
 * - `showAll` — The box heading the list, every city of the year shown; `year` is the year open.
 * - `asPoints` — The second box: the cities shown drawn as points in their holder's colour (2026-11-05).
 * - `show`, `hide` — A city's eye; `city` is its name.
 * - `loading` — While the export is read.
 * - `failed` — The export could not be read; `reason` is what went wrong.
 * - `none` — No city of the export covers the year open; `year` is that year.
 * - `hint` — Under the list: what a double-click does.
 * - `coordinatesTitle`, `bySourcesTitle`, `sourcesTitle`, `personTitle`, `onMapTitle`, `chainTitle` — The headings of a
 *   city's detail (the dev's screen of 2026-11-16; `personTitle`, the person holding it as a bonus, CARTO-780).
 * - `unclaimed` — The verdict when the map has no territory under the city: not at the right place.
 * - `noTerritory` — Under « On the map », no territory under the city.
 * - `notEntered` — Under « By the sources », nobody has entered the holder yet.
 * - `agrees`, `misplaced`, `toDeclare`, `cannotCompare` — The verdict of the comparison by Wikidata id; `territory` is the
 *   sources' holder.
 * - `misplacedLevel` — The chain not followed on the map (the dev, 2026-11-16); `city` is the city, `territory` the title
 *   it should depend on, with the map's name for it, `onMap` the territory the map puts the city in.
 * - `misplacedChain`, `incomplete`, `cannotCompareMap` — The verdict by the city's hierarchical chain (CARTO-435);
 *   `territory` is the territory the map has under it.
 * - `chainEnd` — After the last title of a reading of the chain, how the chain ends; `end` is one of
 *   `chainSovereign`, `chainUnknown`, `chainLoop`.
 * - `chainRankInversion` — Under a reading, a step where the vassal's rank scores higher than its suzerain's
 *   (CARTO-491): `vassal` and `suzerain`, the two titles' names.
 * - `chainTitleReadings` — The chain's heading when it has several readings (the dev, 2026-11-17); `count` how many.
 * - `chainReading` — The label of one of those readings; `number` its rank, from 1.
 * - `stateIncomplete` — The state box of the cities whose chain stops short; `count` how many.
 * - `sourceWhere` — After a source's title (in italics), where in the work; `where` is the place.
 * - `closeDetail` — The button that closes a city's detail.
 * - `filter` — The filter field's accessible name (CARTO-360).
 * - `showFound` — That box while a filter is typed; `count` is how many cities answer it.
 * - `noMatch` — Said in place of the list when no city answers the filter; `query` is what was typed.
 * - `noMatchFilters` — The same, when nothing is typed and the advanced filters let no city through (CARTO-370).
 * - `filters` — The funnel's name and the advanced filters' title.
 * - `filtersOn` — The funnel's name while holders or states are ticked; `count` is how many, both kinds together.
 * - `byState`, `byStateHint` — The section of the states (CARTO-369), and what ticking one does.
 * - `stateMisplaced`, `stateToDeclare`, `stateCannotCompare`, `stateDisputed`, `stateAgrees` — A state's box; `count`
 *   is how many cities of the year are in it.
 * - `disputed` — The verdict of a city in a disputed zone (CARTO-511): `onMap` is the territory under it that holds it by
 *   the sources — by its chain, or by the holder entered —, `territory` the one drawn over it, sharing the ground.
 * - `sortBy` — The sort menu's name (CARTO-382); `sortOn` — its button's, `order` the order in use.
 * - `sortExport`, `sortName`, `sortVerification`, `sortHolder` — The orders in the menu.
 * - `byHolder`, `byHolderHint` — The section of the map's territories, and what ticking one does.
 * - `holderCount` — A box: `name` is the holder's, `count` how many cities of the year the sources give it.
 * - `noWikidata` — A territory of the map with neither a Wikidata id nor a CMS record, greyed; `name` is its name.
 * - `offMap`, `offMapHint` — The section of the holders no territory of the map carries.
 * - `noHolder` — The box of the cities nobody has entered a holder for; `count` is how many.
 * - `untickAll`, `closeFilters` — The dialogue's two buttons.
 * - `filterHolders` — The filter field at the head of the dialogue: its accessible name.
 * - `noHolderMatch` — Said in a section when no country of it answers the filter; `query` is what was typed.
 * - `dotHolder`, `dotVassal`, `dotOffMap`, `dotNotEntered` — The bubble over a row's dot (CARTO-367): `name` is the
 *   holder's, `suzerain` its direct suzerain's in the map's registry; `noWikidata` serves a holder without an id.
 */
export type CitiesPanelMessageKey = keyof typeof en

/** {@link CitiesPanelMessageKey}, in French and English, one JSON per language. */
export const CITIES_PANEL_MESSAGES: Catalogue<CitiesPanelMessageKey> = { fr, en }
